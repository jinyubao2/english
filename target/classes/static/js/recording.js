/**
 * 英语学习平台 - 录音功能模块
 * 提供录音、音频可视化、评分显示等功能
 */

class RecordingManager {
    
    constructor() {
        this.recordingState = {
            isRecording: false,
            isPaused: false,
            isPlaying: false,
            duration: 0,
            audioBlob: null,
            audioUrl: null,
            startTime: null,
            timerInterval: null,
            mediaRecorder: null,
            audioChunks: [],
            audioContext: null,
            analyser: null,
            microphone: null,
            stream: null
        };
        
        // 音频可视化相关
        this.visualization = {
            canvas: null,
            ctx: null,
            animationId: null,
            barWidth: 3,
            barGap: 1,
            barCount: 64,
            maxBarHeight: 60,
            volumeHistory: []
        };
        
        this.initElements();
        this.bindEvents();
    }
    
    /**
     * 初始化DOM元素
     */
    initElements() {
        this.elements = {
            btnRecord: document.getElementById('btnRecord'),
            btnPlayRecording: document.getElementById('btnPlayRecording'),
            btnSubmitRecording: document.getElementById('btnSubmitRecording'),
            btnCancelRecording: document.getElementById('btnCancelRecording'),
            recordingTimer: document.getElementById('recordingTimer'),
            recordingStatus: document.getElementById('recordingStatus'),
            recordingVisualization: document.getElementById('recordingVisualization'),
            recordingProgress: document.getElementById('recordingProgress'),
            volumeMeter: document.getElementById('volumeMeter'),
            scoreDisplay: document.getElementById('scoreDisplay'),
            scoreValue: document.getElementById('scoreValue'),
            scoreLevel: document.getElementById('scoreLevel'),
            scoreFeedback: document.getElementById('scoreFeedback'),
            pronunciationScore: document.getElementById('pronunciationScore'),
            fluencyScore: document.getElementById('fluencyScore'),
            intonationScore: document.getElementById('intonationScore'),
            clarityScore: document.getElementById('clarityScore')
        };
        
        // 初始化可视化canvas
        if (this.elements.recordingVisualization) {
            this.visualization.canvas = this.elements.recordingVisualization;
            this.visualization.ctx = this.visualization.canvas.getContext('2d');
        }
    }
    
    /**
     * 绑定事件监听器
     */
    bindEvents() {
        if (this.elements.btnRecord) {
            this.elements.btnRecord.addEventListener('click', () => this.toggleRecording());
        }
        
        if (this.elements.btnPlayRecording) {
            this.elements.btnPlayRecording.addEventListener('click', () => this.playRecording());
        }
        
        if (this.elements.btnSubmitRecording) {
            this.elements.btnSubmitRecording.addEventListener('click', () => this.submitRecording());
        }
        
        if (this.elements.btnCancelRecording) {
            this.elements.btnCancelRecording.addEventListener('click', () => this.cancelRecording());
        }
    }
    
    /**
     * 检查浏览器是否支持录音
     */
    isRecordingSupported() {
        return !!(navigator.mediaDevices && 
                 navigator.mediaDevices.getUserMedia && 
                 (window.MediaRecorder || window.webkitMediaRecorder));
    }
    
    /**
     * 请求麦克风权限并初始化录音
     */
    async initializeRecording() {
        if (!this.isRecordingSupported()) {
            this.showError('您的浏览器不支持录音功能，请使用Chrome、Edge或Firefox浏览器。');
            return false;
        }
        
        try {
            // 请求麦克风权限
            this.recordingState.stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            
            // 初始化AudioContext用于音频分析
            this.recordingState.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.recordingState.analyser = this.recordingState.audioContext.createAnalyser();
            this.recordingState.microphone = this.recordingState.audioContext.createMediaStreamSource(this.recordingState.stream);
            
            // 配置分析器
            this.recordingState.analyser.fftSize = 256;
            this.recordingState.analyser.smoothingTimeConstant = 0.8;
            this.recordingState.microphone.connect(this.recordingState.analyser);
            
            // 创建MediaRecorder
            const MediaRecorder = window.MediaRecorder || window.webkitMediaRecorder;
            this.recordingState.mediaRecorder = new MediaRecorder(this.recordingState.stream, {
                mimeType: 'audio/webm;codecs=opus',
                audioBitsPerSecond: 128000
            });
            
            // 设置录音数据处理器
            this.recordingState.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordingState.audioChunks.push(event.data);
                }
            };
            
            this.recordingState.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(this.recordingState.audioChunks, { type: 'audio/webm' });
                this.recordingState.audioBlob = audioBlob;
                this.recordingState.audioUrl = URL.createObjectURL(audioBlob);
                
                // 计算录音时长
                this.recordingState.duration = Math.floor((Date.now() - this.recordingState.startTime) / 1000);
                
                // 停止音频可视化
                this.stopVisualization();
                
                // 更新UI状态
                this.updateUIAfterRecording();
                
                console.log('录音完成，时长:', this.recordingState.duration, '秒');
            };
            
            this.recordingState.mediaRecorder.onerror = (event) => {
                console.error('录音错误:', event.error);
                this.showError('录音过程中出现错误，请重试。');
                this.stopRecording();
            };
            
            return true;
            
        } catch (error) {
            console.error('初始化录音失败:', error);
            this.showError('无法访问麦克风，请检查权限设置。');
            return false;
        }
    }
    
    /**
     * 开始/停止录音
     */
    async toggleRecording() {
        if (!this.recordingState.isRecording) {
            // 开始录音
            const initialized = await this.initializeRecording();
            if (!initialized) return;
            
            this.recordingState.audioChunks = [];
            this.recordingState.startTime = Date.now();
            this.recordingState.isRecording = true;
            this.recordingState.mediaRecorder.start(100); // 每100ms收集一次数据
            
            // 开始计时器
            this.startTimer();
            
            // 开始音频可视化
            this.startVisualization();
            
            // 更新UI
            this.updateUIWhileRecording();
            
            console.log('开始录音...');
            
        } else {
            // 停止录音
            this.stopRecording();
        }
    }
    
    /**
     * 停止录音
     */
    stopRecording() {
        if (this.recordingState.mediaRecorder && 
            this.recordingState.isRecording && 
            this.recordingState.mediaRecorder.state !== 'inactive') {
            
            this.recordingState.mediaRecorder.stop();
            this.recordingState.isRecording = false;
            
            // 停止计时器
            this.stopTimer();
            
            // 停止音频流
            if (this.recordingState.stream) {
                this.recordingState.stream.getTracks().forEach(track => track.stop());
            }
            
            console.log('停止录音');
        }
    }
    
    /**
     * 开始计时器
     */
    startTimer() {
        this.stopTimer(); // 确保没有其他计时器运行
        
        this.recordingState.timerInterval = setInterval(() => {
            if (this.recordingState.startTime && this.elements.recordingTimer) {
                const elapsed = Math.floor((Date.now() - this.recordingState.startTime) / 1000);
                const minutes = Math.floor(elapsed / 60);
                const seconds = elapsed % 60;
                this.elements.recordingTimer.textContent = 
                    `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                
                // 限制录音时长（最大5分钟）
                if (elapsed >= 300) {
                    this.stopRecording();
                }
            }
        }, 1000);
    }
    
    /**
     * 停止计时器
     */
    stopTimer() {
        if (this.recordingState.timerInterval) {
            clearInterval(this.recordingState.timerInterval);
            this.recordingState.timerInterval = null;
        }
    }
    
    /**
     * 开始音频可视化
     */
    startVisualization() {
        if (!this.visualization.canvas || !this.recordingState.analyser) return;
        
        const bufferLength = this.recordingState.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        const draw = () => {
            if (!this.recordingState.isRecording && !this.recordingState.isPlaying) {
                return;
            }
            
            this.visualization.animationId = requestAnimationFrame(draw);
            
            // 获取音频数据
            this.recordingState.analyser.getByteFrequencyData(dataArray);
            
            // 清空画布
            this.visualization.ctx.clearRect(0, 0, 
                this.visualization.canvas.width, 
                this.visualization.canvas.height);
            
            // 绘制音频波形
            const barCount = this.visualization.barCount;
            const barWidth = (this.visualization.canvas.width / barCount) - this.visualization.barGap;
            
            for (let i = 0; i < barCount; i++) {
                const barIndex = Math.floor((i / barCount) * bufferLength);
                const barHeight = (dataArray[barIndex] / 255) * this.visualization.maxBarHeight;
                
                // 渐变色效果
                const hue = 200 + (barHeight / this.visualization.maxBarHeight) * 60;
                this.visualization.ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
                
                // 绘制音频条
                const x = i * (barWidth + this.visualization.barGap);
                this.visualization.ctx.fillRect(
                    x, 
                    this.visualization.canvas.height - barHeight,
                    barWidth,
                    barHeight
                );
            }
            
            // 更新音量显示
            this.updateVolumeMeter(dataArray);
        };
        
        draw();
    }
    
    /**
     * 停止音频可视化
     */
    stopVisualization() {
        if (this.visualization.animationId) {
            cancelAnimationFrame(this.visualization.animationId);
            this.visualization.animationId = null;
        }
        
        // 清空画布
        if (this.visualization.ctx) {
            this.visualization.ctx.clearRect(0, 0, 
                this.visualization.canvas.width, 
                this.visualization.canvas.height);
        }
    }
    
    /**
     * 更新音量显示
     */
    updateVolumeMeter(dataArray) {
        if (!this.elements.volumeMeter) return;
        
        // 计算平均音量
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
        }
        const averageVolume = sum / dataArray.length;
        
        // 转换为百分比
        const volumePercent = Math.min(100, (averageVolume / 255) * 100);
        
        // 更新音量条
        this.elements.volumeMeter.style.width = volumePercent + '%';
        
        // 根据音量改变颜色
        if (volumePercent < 30) {
            this.elements.volumeMeter.style.backgroundColor = '#dc3545'; // 红色 - 音量太低
        } else if (volumePercent < 70) {
            this.elements.volumeMeter.style.backgroundColor = '#28a745'; // 绿色 - 合适
        } else {
            this.elements.volumeMeter.style.backgroundColor = '#fd7e14'; // 橙色 - 音量太高
        }
        
        // 保存音量历史
        this.visualization.volumeHistory.push(volumePercent);
        if (this.visualization.volumeHistory.length > 100) {
            this.visualization.volumeHistory.shift();
        }
    }
    
    /**
     * 播放录音
     */
    playRecording() {
        if (!this.recordingState.audioUrl) {
            this.showError('没有可播放的录音');
            return;
        }
        
        if (this.recordingState.isPlaying) {
            // 如果正在播放，停止播放
            if (this.recordingState.audioPlayer) {
                this.recordingState.audioPlayer.pause();
                this.recordingState.audioPlayer.currentTime = 0;
            }
            this.recordingState.isPlaying = false;
            this.updatePlayButton(false);
            return;
        }
        
        // 创建音频播放器
        this.recordingState.audioPlayer = new Audio(this.recordingState.audioUrl);
        this.recordingState.isPlaying = true;
        this.updatePlayButton(true);
        
        // 播放完成事件
        this.recordingState.audioPlayer.onended = () => {
            this.recordingState.isPlaying = false;
            this.updatePlayButton(false);
        };
        
        // 播放错误事件
        this.recordingState.audioPlayer.onerror = () => {
            this.showError('播放录音失败');
            this.recordingState.isPlaying = false;
            this.updatePlayButton(false);
        };
        
        // 开始播放
        this.recordingState.audioPlayer.play().catch(error => {
            console.error('播放失败:', error);
            this.showError('播放失败，请检查音频文件');
            this.recordingState.isPlaying = false;
            this.updatePlayButton(false);
        });
    }
    
    /**
     * 提交录音进行评分
     */
    async submitRecording() {
        if (!this.recordingState.audioBlob) {
            this.showError('请先录制音频');
            return;
        }
        
        // 获取当前文档和句子信息
        const docId = window.currentDocId || sessionStorage.getItem('lastDocId');
        const sentenceIndex = window.currentSentenceIndex || 0;
        const sentenceText = window.currentSentenceText || '';
        
        if (!docId || !sentenceText) {
            this.showError('无法获取当前句子信息');
            return;
        }
        
        // 显示加载状态
        this.showLoading(true);
        
        try {
            // 创建FormData
            const formData = new FormData();
            formData.append('audio', this.recordingState.audioBlob, 'recording.webm');
            formData.append('docId', docId);
            formData.append('sentenceIndex', sentenceIndex.toString());
            formData.append('sentenceText', sentenceText);
            
            // 发送到后端API
            const response = await fetch('/api/recording/score', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                // 显示评分结果
                this.displayScoreResult(result.data);
                console.log('评分结果:', result.data);
            } else {
                throw new Error(result.message || '评分失败');
            }
            
        } catch (error) {
            console.error('提交录音失败:', error);
            this.showError('评分失败: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }
    
    /**
     * 取消录音
     */
    cancelRecording() {
        if (this.recordingState.isRecording) {
            this.stopRecording();
        }
        
        // 清理资源
        if (this.recordingState.audioUrl) {
            URL.revokeObjectURL(this.recordingState.audioUrl);
        }
        
        // 重置状态
        this.resetRecordingState();
        
        // 重置UI
        this.resetUI();
        
        console.log('录音已取消');
    }
    
    /**
     * 重置录音状态
     */
    resetRecordingState() {
        this.recordingState = {
            isRecording: false,
            isPaused: false,
            isPlaying: false,
            duration: 0,
            audioBlob: null,
            audioUrl: null,
            startTime: null,
            timerInterval: null,
            mediaRecorder: null,
            audioChunks: [],
            audioContext: null,
            analyser: null,
            microphone: null,
            stream: null
        };
    }
    
    /**
     * 显示评分结果
     */
    displayScoreResult(scoreData) {
        if (!this.elements.scoreDisplay) return;
        
        // 显示评分区域
        this.elements.scoreDisplay.classList.remove('d-none');
        
        // 更新分数显示
        if (this.elements.scoreValue) {
            this.elements.scoreValue.textContent = scoreData.overallScore.toFixed(1);
        }
        
        if (this.elements.scoreLevel) {
            this.elements.scoreLevel.textContent = this.getScoreLevel(scoreData.overallScore);
        }
        
        if (this.elements.scoreFeedback) {
            this.elements.scoreFeedback.textContent = scoreData.feedback || '';
        }
        
        // 更新各项分数
        if (this.elements.pronunciationScore) {
            this.elements.pronunciationScore.textContent = scoreData.pronunciationScore.toFixed(1);
            this.updateScoreBar('pronunciationBar', scoreData.pronunciationScore);
        }
        
        if (this.elements.fluencyScore) {
            this.elements.fluencyScore.textContent = scoreData.fluencyScore.toFixed(1);
            this.updateScoreBar('fluencyBar', scoreData.fluencyScore);
        }
        
        if (this.elements.intonationScore) {
            this.elements.intonationScore.textContent = scoreData.intonationScore.toFixed(1);
            this.updateScoreBar('intonationBar', scoreData.intonationScore);
        }
        
        if (this.elements.clarityScore) {
            this.elements.clarityScore.textContent = scoreData.clarityScore.toFixed(1);
            this.updateScoreBar('clarityBar', scoreData.clarityScore);
        }
        
        // 显示详细反馈
        this.showFeedbackDetails(scoreData);
    }
    
    /**
     * 获取分数等级
     */
    getScoreLevel(score) {
        if (score >= 90) return '优秀';
        if (score >= 80) return '良好';
        if (score >= 70) return '中等';
        if (score >= 60) return '及格';
        return '需要练习';
    }
    
    /**
     * 更新分数进度条
     */
    updateScoreBar(barId, score) {
        const barElement = document.getElementById(barId);
        if (barElement) {
            barElement.style.width = score + '%';
            
            // 根据分数设置颜色
            if (score >= 80) {
                barElement.style.backgroundColor = '#28a745'; // 绿色
            } else if (score >= 60) {
                barElement.style.backgroundColor = '#fd7e14'; // 橙色
            } else {
                barElement.style.backgroundColor = '#dc3545'; // 红色
            }
        }
    }
    
    /**
     * 显示详细反馈
     */
    showFeedbackDetails(scoreData) {
        // 可以在这里添加更详细的反馈显示逻辑
        console.log('详细评分数据:', scoreData);
    }
    
    /**
     * 更新录音中的UI
     */
    updateUIWhileRecording() {
        if (this.elements.btnRecord) {
            this.elements.btnRecord.innerHTML = '<i class="fas fa-stop-circle mr-1"></i>停止录音';
            this.elements.btnRecord.classList.remove('btn-primary');
            this.elements.btnRecord.classList.add('btn-danger');
        }
        
        if (this.elements.recordingStatus) {
            this.elements.recordingStatus.textContent = '录音中...';
            this.elements.recordingStatus.classList.remove('text-muted');
            this.elements.recordingStatus.classList.add('text-danger');
        }
        
        if (this.elements.recordingProgress) {
            this.elements.recordingProgress.classList.remove('d-none');
        }
        
        // 禁用其他录音相关按钮
        this.setRecordingButtonsState(false);
    }
    
    /**
     * 录音完成后的UI更新
     */
    updateUIAfterRecording() {
        if (this.elements.btnRecord) {
            this.elements.btnRecord.innerHTML = '<i class="fas fa-microphone mr-1"></i>重新录音';
            this.elements.btnRecord.classList.remove('btn-danger');
            this.elements.btnRecord.classList.add('btn-primary');
        }
        
        if (this.elements.recordingStatus) {
            this.elements.recordingStatus.textContent = '录音完成';
            this.elements.recordingStatus.classList.remove('text-danger');
            this.elements.recordingStatus.classList.add('text-success');
        }
        
        // 启用播放和提交按钮
        if (this.elements.btnPlayRecording) {
            this.elements.btnPlayRecording.disabled = false;
        }
        
        if (this.elements.btnSubmitRecording) {
            this.elements.btnSubmitRecording.disabled = false;
        }
    }
    
    /**
     * 更新播放按钮状态
     */
    updatePlayButton(isPlaying) {
        if (!this.elements.btnPlayRecording) return;
        
        if (isPlaying) {
            this.elements.btnPlayRecording.innerHTML = '<i class="fas fa-stop mr-1"></i>停止播放';
            this.elements.btnPlayRecording.classList.remove('btn-outline-primary');
            this.elements.btnPlayRecording.classList.add('btn-danger');
        } else {
            this.elements.btnPlayRecording.innerHTML = '<i class="fas fa-play mr-1"></i>播放录音';
            this.elements.btnPlayRecording.classList.remove('btn-danger');
            this.elements.btnPlayRecording.classList.add('btn-outline-primary');
        }
    }
    
    /**
     * 重置UI状态
     */
    resetUI() {
        if (this.elements.btnRecord) {
            this.elements.btnRecord.innerHTML = '<i class="fas fa-microphone mr-1"></i>开始录音';
            this.elements.btnRecord.classList.remove('btn-danger');
            this.elements.btnRecord.classList.add('btn-primary');
        }
        
        if (this.elements.recordingStatus) {
            this.elements.recordingStatus.textContent = '准备录音';
            this.elements.recordingStatus.classList.remove('text-danger', 'text-success');
            this.elements.recordingStatus.classList.add('text-muted');
        }
        
        if (this.elements.recordingTimer) {
            this.elements.recordingTimer.textContent = '00:00';
        }
        
        if (this.elements.recordingProgress) {
            this.elements.recordingProgress.classList.add('d-none');
        }
        
        if (this.elements.volumeMeter) {
            this.elements.volumeMeter.style.width = '0%';
        }
        
        // 隐藏评分区域
        if (this.elements.scoreDisplay) {
            this.elements.scoreDisplay.classList.add('d-none');
        }
        
        // 重置按钮状态
        this.setRecordingButtonsState(true);
    }
    
    /**
     * 设置录音相关按钮状态
     */
    setRecordingButtonsState(reset) {
        if (this.elements.btnPlayRecording) {
            this.elements.btnPlayRecording.disabled = reset;
        }
        
        if (this.elements.btnSubmitRecording) {
            this.elements.btnSubmitRecording.disabled = reset;
        }
        
        if (this.elements.btnCancelRecording) {
            this.elements.btnCancelRecording.disabled = reset;
        }
    }
    
    /**
     * 显示错误信息
     */
    showError(message) {
        // 这里可以实现一个Toast或Alert组件
        alert(message);
        console.error('录音错误:', message);
    }
    
    /**
     * 显示/隐藏加载状态
     */
    showLoading(show) {
        // 这里可以实现加载指示器
        if (show) {
            console.log('正在提交评分...');
        } else {
            console.log('评分完成');
        }
    }
}

// 全局录音管理器实例
let recordingManager = null;

// 初始化录音功能
function initRecording() {
    recordingManager = new RecordingManager();
    console.log('录音功能初始化完成');
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRecording);
} else {
    initRecording();
}

// 导出到全局
window.RecordingManager = RecordingManager;
window.recordingManager = recordingManager;
window.initRecording = initRecording;