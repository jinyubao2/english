/**
 * 英语学习平台 - 学习模式 JavaScript
 * 核心功能：Web Speech API 朗读、上一句/下一句/重播、语速控制、键盘快捷键
 * 
 * 修复说明：
 *  1. 使用简化的 voices 获取逻辑，兼容所有浏览器
 *  2. 确保 cancel() 后有足够延迟再 speak()
 *  3. 添加详细错误日志便于调试
 */

$(function () {

    // ─────────────────────────────────────────
    //  全局状态
    // ─────────────────────────────────────────
    var state = {
        docId: null,
        sentences: [],
        currentIndex: 0,
        total: 0,
        speechRate: 1.0, // 默认调整为正常语速（1.0）
        isSpeaking: false,
        isRecording: false,
        autoPlay: false,
        utterance: null,
        voicesLoaded: false,
        englishVoice: null,
        mediaRecorder: null,
        audioChunks: [],
        audioBlob: null,
        audioUrl: null,
        clickDebounce: false, // 防止重复点击的防抖标志
        justSpoken: false // 标记是否刚刚朗读完成，用于显示重播状态
    };

    // ─────────────────────────────────────────
    //  设备检测
    // ─────────────────────────────────────────
    // 检测是否为触摸设备
    var isTouchDevice = ('ontouchstart' in window) || 
                        (navigator.maxTouchPoints > 0) || 
                        (navigator.msMaxTouchPoints > 0);
    
    // 检测是否为移动设备
    var isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    console.log('[Device] 触摸设备:', isTouchDevice, '移动设备:', isMobileDevice);
    
    // 如果是触摸设备，添加特定优化
    if (isTouchDevice) {
        // 为触摸设备添加特定类名
        $('body').addClass('touch-device');
        
        // 为所有触摸按钮添加优化
        $('[data-touch="true"]').css({
            'touch-action': 'manipulation',
            '-webkit-tap-highlight-color': 'transparent'
        });
    }

    // ─────────────────────────────────────────
    //  Web Speech API 初始化检查
    // ─────────────────────────────────────────
    var speechSupported = 'speechSynthesis' in window;
    console.log('[Speech] 支持状态:', speechSupported);
    
    if (!speechSupported) {
        $('#noSpeechModal').modal('show');
    }

    // ─────────────────────────────────────────
    //  语音引擎初始化与预激活（解决 Chrome 首次播放无声问题）
    // ─────────────────────────────────────────
    function initSpeechEngine() {
        if (!speechSupported) return;
        
        console.log('[Speech] 开始初始化语音引擎');
        
        // 检测语音引擎状态
        var engineState = {
            initialized: false,
            voicesLoaded: false,
            ready: false
        };
        
        // 尝试加载语音列表
        function loadEngineVoices() {
            var voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                engineState.voicesLoaded = true;
                console.log('[Speech] 语音列表已加载，数量:', voices.length);
                return true;
            }
            return false;
        }
        
        // 预激活语音引擎
        function activateEngine() {
            try {
                // 创建一个短的 utterance 激活 Chrome 语音引擎
                var initUtterance = new SpeechSynthesisUtterance(' ');
                initUtterance.lang = 'en-US';
                initUtterance.volume = 0;
                initUtterance.rate = 1.0;
                initUtterance.pitch = 1.0;
                
                initUtterance.onend = function() {
                    engineState.initialized = true;
                    engineState.ready = true;
                    console.log('[Speech] 语音引擎初始化完成');
                };
                
                initUtterance.onerror = function(e) {
                    console.warn('[Speech] 预激活失败:', e.error);
                    // 即使失败也标记为已尝试
                    engineState.initialized = true;
                };
                
                window.speechSynthesis.speak(initUtterance);
                // 注意：不在这里立即 cancel，让 utterance 自然结束（volume=0，用户听不到）
                // 立即 cancel 会导致引擎进入异常状态，反而阻止后续正常朗读
                console.log('[Speech] 语音引擎预激活已启动');
                
            } catch (err) {
                console.error('[Speech] 引擎激活异常:', err);
            }
        }
        
        // 检查是否已经有语音
        if (loadEngineVoices()) {
            engineState.voicesLoaded = true;
        }
        
        // 尝试激活引擎
        activateEngine();
        
        // 设置语音列表加载监听
        if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
            window.speechSynthesis.onvoiceschanged = function () {
                console.log('[Speech] voiceschanged 事件触发');
                loadEngineVoices();
            };
        }
        
        return engineState;
    }

    // 多阶段初始化策略
    function initSpeechSystem() {
        // 第一阶段：页面加载时尝试初始化
        console.log('[Speech] 第一阶段：页面加载初始化');
        setTimeout(initSpeechEngine, 500);
        
        // 第二阶段：DOM准备好后再次尝试
        $(document).ready(function() {
            console.log('[Speech] 第二阶段：DOM就绪后初始化');
            setTimeout(initSpeechEngine, 1000);
        });
        
        // 第三阶段：用户第一次交互时尝试
        var interactionHandler = function() {
            console.log('[Speech] 第三阶段：用户交互时初始化');
            initSpeechEngine();
            document.removeEventListener('click', interactionHandler);
            document.removeEventListener('keydown', interactionHandler);
            document.removeEventListener('touchstart', interactionHandler);
        };
        
        document.addEventListener('click', interactionHandler, { once: true });
        document.addEventListener('keydown', interactionHandler, { once: true });
        document.addEventListener('touchstart', interactionHandler, { once: true });
    }
    
    // 启动语音系统初始化
    initSpeechSystem();

    // ─────────────────────────────────────────
    //  语音系统就绪检查
    // ─────────────────────────────────────────
    function checkSpeechReady() {
        if (!speechSupported) return false;
        
        var voices = window.speechSynthesis.getVoices();
        var hasVoices = voices.length > 0;
        var hasEnglishVoices = false;
        
        // 检查是否有英文语音
        for (var i = 0; i < voices.length; i++) {
            var v = voices[i];
            if (v.lang && (v.lang === 'en-US' || v.lang.toLowerCase().startsWith('en'))) {
                hasEnglishVoices = true;
                break;
            }
        }
        
        console.log('[Speech] 系统检查 - 语音数量:', voices.length, '有英文语音:', hasEnglishVoices);
        return hasVoices && hasEnglishVoices;
    }
    
    // 监听语音系统就绪状态
    if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = function () {
            console.log('[Speech] voiceschanged 事件触发');
            if (checkSpeechReady()) {
                console.log('[Speech] 语音系统已就绪');
                state.voicesLoaded = true;
            }
        };
    }

    // ─────────────────────────────────────────
    //  初始化：读取 docId 并加载文档
    // ─────────────────────────────────────────
    function init() {
        var appData = $('#appData');
        var docId = appData.data('docid') || getUrlParam('docId') || sessionStorage.getItem('lastDocId');

        if (!docId) {
            showNoDocAlert();
            return;
        }

        state.docId = docId;
        loadDocument(docId);
    }

    function loadDocument(docId) {
        $.get('/api/document/' + docId, function (response) {
            if (response.success && response.data) {
                var data = response.data;
                state.sentences = data.sentences;
                state.total = data.totalSentences;
                state.currentIndex = 0;

                // 设置文档名
                var docName = data.fileName || sessionStorage.getItem('lastDocName') || '未知文档';
                $('#navDocName').text(docName);
                document.title = '英语学习 - ' + docName;

                // 显示界面
                $('#loadingSpinner').addClass('d-none');
                $('#sentenceContent').removeClass('d-none');
                $('#btnControlGroup').removeClass('d-none');

                // 初始渲染
                renderSentence(0);
                renderSentenceList();
                updateProgress();

                console.log('[Init] 文档加载完成，句子数:', state.total);

            } else {
                showNoDocAlert();
            }
        }).fail(function () {
            showNoDocAlert();
        });
    }

    // ─────────────────────────────────────────
    //  渲染句子
    // ─────────────────────────────────────────
    function renderSentence(index) {
        if (index < 0 || index >= state.sentences.length) return;

        var sentence = state.sentences[index];
        state.currentIndex = index;

        // 文字切换动画
        var $text = $('#sentenceText');
        $text.addClass('fade-out');

        setTimeout(function () {
            $text.text(sentence);
            $text.removeClass('fade-out').addClass('fade-in');

            setTimeout(function () {
                $text.removeClass('fade-in');
            }, 400);
        }, 200);

        // 句子序号
        $('#sentenceNumber').text(index + 1);

        // 重置朗读状态（切换到新句子时）
        state.justSpoken = false;
        
        // 更新按钮状态
        $('#btnPrev').prop('disabled', index === 0);
        $('#btnNext').prop('disabled', index === state.sentences.length - 1);
        updateSpeakButtonUI(); // 更新朗读按钮状态

        updateProgress();
        updateSentenceListActive(index);
        setStatus('ready');
    }

    function updateProgress() {
        var index = state.currentIndex;
        var total = state.total;
        var percent = total > 0 ? Math.round(((index + 1) / total) * 100) : 0;

        $('#currentIndexDisplay').text(index + 1);
        $('#totalSentences').text(total);
        $('#learnProgress').css('width', percent + '%');
        $('#progressPercent').text(percent + '%');
    }

    // ─────────────────────────────────────────
    //  语音优化函数
    // ─────────────────────────────────────────
    function addSpeechPauses(text) {
        // 移除SSML标签，改用纯文本
        // 对于简单句子，返回原始文本
        if (text.length < 50) {
            return text;
        }
        
        // 对于长句子，在标点后添加空格作为停顿提示
        var result = text
            .replace(/[,;]/g, '$& ')   // 逗号、分号后添加空格
            .replace(/[.!?]/g, '$& ')   // 句号、问号后添加空格
            .replace(/[:]/g, '$& ');    // 冒号后添加空格
            
        return result;
    }

    // ─────────────────────────────────────────
    //  Web Speech API 朗读 - 优化版
    // ─────────────────────────────────────────
    function speakSentence(index) {
        if (!speechSupported) {
            alert('您的浏览器不支持语音功能，建议使用 Chrome 或 Edge 浏览器。');
            return;
        }

        var sentence = state.sentences[index];
        if (!sentence) return;
        
        // 检查语音系统是否已就绪（宽松检查：只要有任意语音就可以继续）
        if (!state.voicesLoaded) {
            console.log('[Speak] 语音系统未就绪，检查中...');
            var voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                // 只要有语音（无论是否英文），就标记为已加载并继续
                state.voicesLoaded = true;
                console.log('[Speak] 语音系统已就绪，可用语音数:', voices.length);
            } else {
                // 完全没有语音时才给出提示，但不阻止朗读（浏览器可能使用默认语音）
                console.warn('[Speak] 语音列表为空，尝试使用系统默认语音继续朗读');
                // 不再 return，让浏览器自己决定是否能朗读
                state.voicesLoaded = true; // 避免每次都检查
            }
        }

        console.log('[Speak] 开始朗读:', sentence.substring(0, 30));
        console.log('[Speak] 当前 pending:', window.speechSynthesis.pending);
        console.log('[Speak] 当前 speaking:', window.speechSynthesis.speaking);
        console.log('[Speak] 当前 paused:', window.speechSynthesis.paused);
        console.log('[Speak] 当前 isSpeaking:', state.isSpeaking);

        // 防止在朗读启动过程中重复调用 - 只依赖 state.isSpeaking，避免依赖 speechSynthesis 异步状态
        // 注意：cancel() 后 speechSynthesis.speaking 可能有短暂延迟才变为 false，
        //       因此不在此处依赖它做阻断判断，避免竞态条件
        if (state.isSpeaking) {
            console.log('[Speak] 已经在朗读中（state.isSpeaking=true），忽略重复调用');
            return;
        }

        // 设置正在启动朗读标志，防止竞态条件
        state.isSpeaking = true;
        state.justSpoken = false; // 开始朗读时重置重播标记
        console.log('[Speak] 设置 isSpeaking = true');
        
        // 更新按钮状态为朗读中
        updateSpeakButtonUI();
        $('#btnSpeak').prop('disabled', true)
            .addClass('disabled speaking-disabled')
            .find('.btn-label').text('朗读中...');

        // 关键：如果语音引擎有残留，先 cancel，然后等一个微任务再 speak
        // Chrome 中 cancel() 是异步的，紧接着 speak() 会导致无声
        var needDelay = window.speechSynthesis.speaking || window.speechSynthesis.pending;
        if (needDelay) {
            window.speechSynthesis.cancel();
        }
        
        // 重新获取语音（每次都重新获取，确保有语音）
        var allVoices = window.speechSynthesis.getVoices();
        console.log('[Speak] 可用语音数:', allVoices.length);
        
        // 创建 utterance
        var utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = 'en-US';
        
        // 针对简单单词优化语音参数
        if (sentence.trim().length < 10) {
            // 简单单词：使用更自然的语速和音调
            utterance.rate = 1.0; // 正常语速
            utterance.pitch = 1.0; // 正常音调
            utterance.volume = 1.0; // 正常音量
        } else {
            // 长句子：保持原有优化
            utterance.rate = Math.max(0.7, Math.min(1.2, state.speechRate));
            utterance.pitch = 0.9; // 稍微降低音调
            utterance.volume = 0.95; // 稍微降低音量
        }
        
        // 设置语音文本（不添加可能引起问题的SSML）
        utterance.text = sentence;
        
        // 简化语音选择逻辑 - 避免复杂的评分系统
        var selectedVoice = null;
        
        // 简单的语音选择逻辑
        for (var i = 0; i < allVoices.length; i++) {
            var v = allVoices[i];
            console.log('[Voice]', v.name, v.lang);
            
            // 优先选择标准美式英语语音
            if (v.lang === 'en-US') {
                // 避免选择可能有问题的高级语音
                if (!v.name.toLowerCase().includes('premium') && 
                    !v.name.toLowerCase().includes('enhanced') &&
                    !v.name.toLowerCase().includes('natural')) {
                    selectedVoice = v;
                    break;
                }
            }
        }
        
        // 如果没有找到美式英语，找任何英文语音
        if (!selectedVoice) {
            for (var i = 0; i < allVoices.length; i++) {
                var v = allVoices[i];
                if (v.lang && v.lang.toLowerCase().startsWith('en')) {
                    selectedVoice = v;
                    break;
                }
            }
        }
        
        // 使用选中的语音
        if (selectedVoice) {
            utterance.voice = selectedVoice;
            console.log('[Speak] 使用语音:', selectedVoice.name);
        } else {
            console.warn('[Speak] 未找到合适的英文语音，将使用系统默认语音');
        }

        // 开始事件
        utterance.onstart = function () {
            console.log('[Speak] onstart 触发');
            // 注意：state.isSpeaking 已经在 speakSentence 开始时设置为 true
            // 这里只更新UI状态
            setSpeakingUI(true);
        };

        // 结束事件
        utterance.onend = function () {
            console.log('[Speak] onend 触发');
            state.isSpeaking = false;
            state.justSpoken = true; // 标记为刚刚朗读完成
            state.clickDebounce = false; // 重置防抖状态
            
            setSpeakingUI(false);
            updateSpeakButtonUI(); // 更新按钮状态为重播
            setStatus('ready');

            if (state.autoPlay && state.currentIndex < state.total - 1) {
                setTimeout(function () {
                    goNext();
                    setTimeout(function () {
                        speakSentence(state.currentIndex);
                    }, 600);
                }, 800);
            }
        };

        // 错误事件
        utterance.onerror = function (e) {
            console.error('[Speak] onerror:', e.error);
            state.isSpeaking = false;
            state.justSpoken = false; // 发生错误时不显示重播
            state.clickDebounce = false; // 重置防抖状态
            
            setSpeakingUI(false);
            updateSpeakButtonUI(); // 更新按钮状态
            if (e.error !== 'interrupted' && e.error !== 'canceled') {
                setStatus('ready');
            }
        };

        setStatus('speaking');
        
        // 封装实际的 speak 调用
        function doSpeak() {
            // 关键修复：确保 speech synthesis 引擎处于活跃状态
            if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
            }
            
            // 开始朗读
            try {
                window.speechSynthesis.speak(utterance);
                console.log('[Speak] speak() 已调用');
                console.log('[Speak] pending:', window.speechSynthesis.pending);
                console.log('[Speak] speaking:', window.speechSynthesis.speaking);
                
                // 监控语音启动状态（用于检测超时）
                var checkCount = 0;
                var maxChecks = 10; // 最多检查5秒（10次*500ms）
                
                var checkInterval = setInterval(function() {
                    checkCount++;
                    console.log('[Speak] 检查语音启动状态 - 第', checkCount, '次检查',
                               'speaking:', window.speechSynthesis.speaking,
                               'pending:', window.speechSynthesis.pending);
                    
                    // 如果语音已开始，清除检查
                    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                        console.log('[Speak] 语音已正常启动，停止监控');
                        clearInterval(checkInterval);
                    }
                    // 如果检查次数达到上限
                    else if (checkCount >= maxChecks) {
                        console.warn('[Speak] 语音启动超时，可能被浏览器阻止或需要用户交互');
                        clearInterval(checkInterval);
                        
                        // 更新状态，但不自动重试（避免重复）
                        state.isSpeaking = false;
                        state.justSpoken = false;
                        state.clickDebounce = false;
                        
                        setSpeakingUI(false);
                        updateSpeakButtonUI();
                        setStatus('ready');
                        
                        // 显示用户友好的提示
                        showSpeechErrorAlert('语音启动失败，请确保浏览器允许语音播放，或点击页面激活语音功能');
                    }
                }, 500); // 每500ms检查一次
                
            } catch (err) {
                console.error('[Speak] speak() 异常:', err);
                // 异常处理
                state.isSpeaking = false;
                state.justSpoken = false;
                state.clickDebounce = false;
                
                setSpeakingUI(false);
                updateSpeakButtonUI();
                setStatus('ready');
            }
        }
        
        // 如果之前有 cancel，给一个短延迟确保引擎完全清空再 speak
        if (needDelay) {
            console.log('[Speak] 检测到 cancel，延迟 80ms 后再 speak');
            setTimeout(doSpeak, 80);
        } else {
            doSpeak();
        }
    }   // ← speakSentence 函数结束

    function stopSpeaking() {
        console.log('[Speak] stopSpeaking');
        console.log('[Speak] 停止前状态 - isSpeaking:', state.isSpeaking, 
                   'speaking:', window.speechSynthesis ? window.speechSynthesis.speaking : 'N/A',
                   'pending:', window.speechSynthesis ? window.speechSynthesis.pending : 'N/A');
        
        if (window.speechSynthesis) {
            // 强制停止所有语音活动
            window.speechSynthesis.cancel();
            
            // 额外停止任何可能残留的语音
            if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                console.log('[Speak] 强制停止残留语音');
                try {
                    window.speechSynthesis.cancel(); // 再次调用确保停止
                } catch (e) {
                    console.error('[Speak] 停止语音时出错:', e);
                }
            }
        }
        
        // 强制重置状态
        state.isSpeaking = false;
        state.justSpoken = false; // 停止时重置重播标记
        state.clickDebounce = false; // 重置防抖状态
        
        // 确保UI状态同步
        setSpeakingUI(false);
        updateSpeakButtonUI(); // 更新按钮状态
        setStatus('ready');
        
        console.log('[Speak] 停止后状态 - isSpeaking:', state.isSpeaking);
    }
    
    // ─────────────────────────────────────────
    //  录音功能 - 纯录音，不打分
    // ─────────────────────────────────────────
    function initRecording() {
        // 检查是否支持录音API
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            console.warn('[Recording] 浏览器不支持录音功能');
            $('#btnRecord').prop('disabled', true).addClass('disabled')
                .find('.btn-label').text('不支持录音');
            return false;
        }
        return true;
    }
    
    async function startRecording() {
        console.log('[Recording] 开始录音');
        
        if (state.isRecording) {
            console.log('[Recording] 已经在录音中');
            return;
        }
        
        try {
            // 请求麦克风权限
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // 创建MediaRecorder实例
            state.mediaRecorder = new MediaRecorder(stream);
            state.audioChunks = [];
            
            // 收集音频数据
            state.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    state.audioChunks.push(event.data);
                }
            };
            
            // 录音结束时的处理
            state.mediaRecorder.onstop = () => {
                console.log('[Recording] 录音结束，数据长度:', state.audioChunks.length);
                
                // 创建Blob对象
                state.audioBlob = new Blob(state.audioChunks, { type: 'audio/webm' });
                state.audioUrl = URL.createObjectURL(state.audioBlob);
                
                console.log('[Recording] 录音已保存，大小:', state.audioBlob.size, '字节');
                
// 更新UI
            state.isRecording = false;
            setRecordingUI(false);
            setStatus('ready');
            
            // 启用播放录音按钮和下载按钮
            $('#btnPlayRecording').prop('disabled', false);
            $('#btnDownloadRecording').prop('disabled', false);
            console.log('[Recording] 播放录音按钮和下载按钮已启用');
            };
            
            // 开始录音
            state.mediaRecorder.start();
            state.isRecording = true;
            setRecordingUI(true);
            setStatus('recording');
            
            console.log('[Recording] 录音已开始');
            
        } catch (err) {
            console.error('[Recording] 录音失败:', err);
            alert('无法访问麦克风。请检查浏览器权限设置。');
        }
    }
    
    function stopRecording() {
        if (!state.isRecording || !state.mediaRecorder) {
            console.log('[Recording] 未在录音状态');
            return;
        }
        
        console.log('[Recording] 停止录音');
        
        if (state.mediaRecorder.state !== 'inactive') {
            state.mediaRecorder.stop();
        }
        
        // 停止所有音频轨道
        if (state.mediaRecorder.stream) {
            state.mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
    }
    
    function playRecording() {
        if (!state.audioUrl) {
            console.log('[Recording] 没有可播放的录音');
            return;
        }
        
        console.log('[Recording] 播放录音');
        
        const audio = new Audio(state.audioUrl);
        audio.controls = false;
        
        audio.onended = () => {
            console.log('[Recording] 录音播放完毕');
            audio.remove();
        };
        
        audio.onerror = (err) => {
            console.error('[Recording] 播放失败:', err);
            alert('播放录音失败');
        };
        
        // 播放录音
        audio.play().catch(err => {
            console.error('[Recording] 播放失败:', err);
            alert('无法播放录音：' + err.message);
        });
    }
    
    // 下载录音文件
    function downloadRecording() {
        if (!state.audioBlob || !state.audioUrl) {
            console.log('[Recording] 没有可下载的录音文件');
            alert('请先进行录音！');
            return;
        }
        
        console.log('[Recording] 开始下载录音文件');
        
        // 创建下载链接
        const currentSentence = state.sentences[state.currentIndex];
        const fileName = `recording_sentence_${state.currentIndex + 1}_${Date.now()}.webm`;
        
        // 创建下载链接元素
        const a = document.createElement('a');
        a.href = state.audioUrl;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        
        // 触发下载
        a.click();
        
        // 清理
        setTimeout(() => {
            document.body.removeChild(a);
            console.log('[Recording] 录音文件下载完成:', fileName);
        }, 100);
    }
    
    function setRecordingUI(isRecording) {
        var $btn = $('#btnRecord');
        var $icon = $('#recordIcon');
        var $label = $('#recordLabel');
        
        if (isRecording) {
            $btn.removeClass('btn-success').addClass('btn-danger');
            $icon.removeClass('fa-microphone').addClass('fa-stop');
            $label.text('停止录音');
            $btn.addClass('recording');
        } else {
            $btn.removeClass('btn-danger recording').addClass('btn-success');
            $icon.removeClass('fa-stop').addClass('fa-microphone');
            $label.text('录音');
        }
    }
    
    // 测试简单单词的语音转换
    function testSimpleWords() {
        if (!speechSupported) return;
        
        var testWords = ['Hello!', 'Hello', 'Hi', 'Yes', 'No', 'OK'];
        var results = [];
        
        console.log('[Test] 开始测试简单单词语音转换');
        
        for (var i = 0; i < testWords.length; i++) {
            var word = testWords[i];
            var utterance = new SpeechSynthesisUtterance(word);
            utterance.lang = 'en-US';
            utterance.rate = 1.0;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;
            
            // 监听语音事件
            utterance.onstart = function(word) {
                return function() {
                    console.log('[Test] 开始朗读:', word);
                };
            }(word);
            
            utterance.onend = function(word) {
                return function() {
                    console.log('[Test] 完成朗读:', word);
                    results.push({word: word, status: 'success'});
                };
            }(word);
            
            utterance.onerror = function(word) {
                return function(e) {
                    console.error('[Test] 朗读错误:', word, e.error);
                    results.push({word: word, status: 'error', error: e.error});
                };
            }(word);
            
            // 延迟播放每个单词
            setTimeout(function(utt) {
                return function() {
                    window.speechSynthesis.speak(utt);
                };
            }(utterance), i * 1000);
        }
        
        // 输出测试结果
        setTimeout(function() {
            console.log('[Test] 语音测试结果:', results);
        }, testWords.length * 1000 + 1000);
    }

    function setSpeakingUI(isSpeaking) {
        var $btn = $('#btnSpeak');
        var $icon = $('#speakIcon');
        var $label = $('#speakLabel');
        var $wave = $('#soundWave');
        var $text = $('#sentenceText');

        if (isSpeaking) {
            // 注意：按钮的禁用状态和文本已经在 speakSentence() 中设置
            // 这里只更新音波动画和句子文本样式
            $wave.removeClass('d-none');
            $text.addClass('speaking');
        } else {
            // 注意：按钮的启用状态和文本已经在 onend/onerror/stopSpeaking() 中设置
            // 这里只更新音波动画和句子文本样式
            $wave.addClass('d-none');
            $text.removeClass('speaking');
        }
    }

    // 更新朗读按钮的UI状态
    function updateSpeakButtonUI() {
        var $btn = $('#btnSpeak');
        var $icon = $('#speakIcon');
        var $label = $('#speakLabel');
        
        $btn.removeClass('btn-primary btn-danger btn-info');
        
        if (state.isSpeaking) {
            // 朗读中：显示停止按钮
            $btn.addClass('btn-danger');
            $icon.removeClass().addClass('fas fa-stop');
            $label.text('停止');
            $btn.prop('disabled', false); // 确保按钮可点击
        } else if (state.justSpoken) {
            // 刚刚朗读完成：显示重播按钮
            $btn.addClass('btn-info');
            $icon.removeClass().addClass('fas fa-redo');
            $label.text('重播');
            $btn.prop('disabled', false);
        } else {
            // 准备朗读：显示朗读按钮
            $btn.addClass('btn-primary');
            $icon.removeClass().addClass('fas fa-volume-up');
            $label.text('朗读');
            $btn.prop('disabled', false);
        }
    }

    // ─────────────────────────────────────────
    //  状态显示
    // ─────────────────────────────────────────
    function setStatus(status) {
        var $badge = $('#statusBadge');
        var $icon = $('#statusIcon');
        var $text = $('#statusText');

        $badge.removeClass('status-ready status-speaking status-paused status-done status-recording');

        switch (status) {
            case 'speaking':
                $badge.addClass('status-speaking');
                $icon.removeClass().addClass('fas fa-volume-up mr-1');
                $text.text('正在朗读...');
                break;
            case 'recording':
                $badge.addClass('status-recording');
                $icon.removeClass().addClass('fas fa-microphone mr-1');
                $text.text('正在录音...');
                break;
            case 'done':
                $badge.addClass('status-done');
                $icon.removeClass().addClass('fas fa-check-circle mr-1');
                $text.text('已完成全部句子');
                break;
            default:
                $badge.addClass('status-ready');
                $icon.removeClass().addClass('fas fa-circle mr-1');
                $text.text('准备就绪');
        }
    }

    // ─────────────────────────────────────────
    //  导航函数
    // ─────────────────────────────────────────
    function goPrev() {
        if (state.currentIndex > 0) {
            stopSpeaking();
            // 确保语音完全停止后再切换句子
            setTimeout(function() {
                renderSentence(state.currentIndex - 1);
            }, 100);
        }
    }

    function goNext() {
        if (state.currentIndex < state.total - 1) {
            stopSpeaking();
            // 确保语音完全停止后再切换句子
            setTimeout(function() {
                renderSentence(state.currentIndex + 1);
            }, 100);
        } else {
            setStatus('done');
        }
    }

    function replayCurrent() {
        // 如果正在朗读，先停止
        if (state.isSpeaking) {
            console.log('[Replay] 正在朗读中，先停止');
            stopSpeaking();
        }
        
        // 重置重播状态，避免状态冲突
        state.justSpoken = false;
        
        // 短暂延迟确保 cancel() 操作完成
        setTimeout(function () {
            // 只检查 state.isSpeaking，避免依赖异步的 speechSynthesis.speaking
            if (!state.isSpeaking) {
                console.log('[Replay] 开始重播');
                speakSentence(state.currentIndex);
            } else {
                console.log('[Replay] 状态检查失败，取消重播');
            }
        }, 150);
    }

    // ─────────────────────────────────────────
    //  按钮事件绑定
    // ─────────────────────────────────────────
    $('#btnPrev').on('click', function () {
        goPrev();
    });

    $('#btnNext').on('click', function () {
        goNext();
    });

    // 激活语音按钮（解决 Chrome 首次播放无声）
    $('#btnActivate').on('click', function () {
        console.log('[Activate] 点击激活语音引擎');
        
        // 尝试激活语音引擎
        if (window.speechSynthesis) {
            // 播放一个短的测试声音来激活引擎
            var activateUtterance = new SpeechSynthesisUtterance('Ready');
            activateUtterance.lang = 'en-US';
            activateUtterance.volume = 1;
            activateUtterance.rate = 1;
            
            // 确保有英文语音
            var voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                var enVoice = voices.find(function(v) { return v.lang === 'en-US'; });
                if (enVoice) activateUtterance.voice = enVoice;
            }
            
            window.speechSynthesis.speak(activateUtterance);
            
            // 禁用按钮，表示已激活
            $('#btnActivate').prop('disabled', true).removeClass('btn-warning').addClass('btn-success');
            $('#btnActivate .btn-label').text('已激活');
            
            console.log('[Activate] 语音引擎已激活');
            alert('语音引擎已激活！现在可以点击"朗读"按钮了');
        }
    });

    $('#btnSpeak').on('click', function () {
        // 防止重复点击的防抖机制
        if (state.clickDebounce) {
            console.log('[Click] btnSpeak 防抖中，忽略点击');
            return;
        }
        
        console.log('[Click] btnSpeak clicked, isSpeaking:', state.isSpeaking, 'justSpoken:', state.justSpoken);
        
        // 如果按钮被禁用（正在朗读中），忽略点击
        if ($(this).prop('disabled')) {
            console.log('[Click] 按钮已禁用，忽略点击');
            return;
        }
        
        // 设置防抖锁定
        state.clickDebounce = true;
        setTimeout(function() {
            state.clickDebounce = false;
        }, 500); // 500ms防抖时间
        
        if (state.isSpeaking) {
            // 正在朗读：停止朗读
            stopSpeaking();
        } else if (state.justSpoken) {
            // 刚刚朗读完成：重播
            replayCurrent();
        } else {
            // 准备状态：开始朗读
            speakSentence(state.currentIndex);
        }
    });
    
    // 录音按钮事件
    $('#btnRecord').on('click', function () {
        console.log('[Click] btnRecord clicked, isRecording:', state.isRecording);
        if (state.isRecording) {
            stopRecording();
        } else {
            // 如果正在朗读，先停止
            if (state.isSpeaking) {
                stopSpeaking();
            }
            startRecording();
        }
    });
    
    // 播放录音按钮事件
    $('#btnPlayRecording').on('click', function () {
        console.log('[Click] btnPlayRecording clicked');
        playRecording();
    });
    
    // 下载录音按钮事件
    $('#btnDownloadRecording').on('click', function () {
        console.log('[Click] btnDownloadRecording clicked');
        downloadRecording();
    });

    // 语速控制
    $('.btn-speed').on('click', function () {
        var speed = parseFloat($(this).data('speed'));
        state.speechRate = speed;
        $('.btn-speed').removeClass('active');
        $(this).addClass('active');

        if (state.isSpeaking) {
            replayCurrent();
        }
    });

    // 自动播放开关
    $('#autoPlaySwitch').on('change', function () {
        state.autoPlay = $(this).is(':checked');
    });

    // 句子列表折叠图标
    $('#sentenceList').on('show.bs.collapse', function () {
        $('#listToggleIcon').removeClass('fa-chevron-down').addClass('fa-chevron-up');
    }).on('hide.bs.collapse', function () {
        $('#listToggleIcon').removeClass('fa-chevron-up').addClass('fa-chevron-down');
    });

    // ─────────────────────────────────────────
    //  键盘快捷键
    // ─────────────────────────────────────────
    $(document).on('keydown', function (e) {
        if ($(e.target).is('input, textarea, select')) return;

        switch (e.key) {
            case ' ':
            case 'Space':
                e.preventDefault();
                // 防止重复触发的防抖机制
                if (state.clickDebounce) {
                    console.log('[Keyboard] Space 键防抖中，忽略');
                    return;
                }
                
                // 如果按钮被禁用（正在朗读中），忽略空格键
                if ($('#btnSpeak').prop('disabled')) {
                    console.log('[Keyboard] 朗读按钮已禁用，忽略空格键');
                    return;
                }
                
                state.clickDebounce = true;
                setTimeout(function() {
                    state.clickDebounce = false;
                }, 500); // 500ms防抖时间
                
                if (state.isSpeaking) {
                    // 正在朗读：停止朗读
                    stopSpeaking();
                } else if (state.justSpoken) {
                    // 刚刚朗读完成：重播
                    replayCurrent();
                } else {
                    // 准备状态：开始朗读
                    speakSentence(state.currentIndex);
                }
                break;
            case 'ArrowLeft':
                e.preventDefault();
                goPrev();
                break;
            case 'ArrowRight':
                e.preventDefault();
                goNext();
                break;
            case 'r':
            case 'R':
                if (e.ctrlKey || e.metaKey) {
                    // Ctrl+R 录音快捷键
                    e.preventDefault();
                    if (state.isRecording) {
                        stopRecording();
                    } else {
                        // 如果正在朗读，先停止
                        if (state.isSpeaking) {
                            stopSpeaking();
                        }
                        startRecording();
                    }
                } else {
                    // R 键重播（额外快捷键）
                    e.preventDefault();
                    // 如果按钮被禁用（正在朗读中），忽略R键
                    if ($('#btnSpeak').prop('disabled')) {
                        console.log('[Keyboard] 朗读按钮已禁用，忽略R键');
                        return;
                    }
                    replayCurrent();
                }
                break;
            case 'p':
            case 'P':
                if (e.ctrlKey || e.metaKey) {
                    // Ctrl+P 播放录音快捷键
                    e.preventDefault();
                    playRecording();
                }
                break;
        }
    });

    // ─────────────────────────────────────────
    //  句子列表渲染
    // ─────────────────────────────────────────
    function renderSentenceList() {
        var html = '';
        state.sentences.forEach(function (s, i) {
            html += '<div class="sentence-list-item' + (i === 0 ? ' active' : '') + '" data-index="' + i + '">' +
                '<span class="s-num">' + (i + 1) + '</span>' +
                '<span class="s-text">' + escapeHtml(s) + '</span>' +
            '</div>';
        });
        $('#sentenceListBody').html(html);

        $(document).on('click', '.sentence-list-item', function () {
            var index = parseInt($(this).data('index'));
            stopSpeaking();
            renderSentence(index);
        });
    }

    function updateSentenceListActive(index) {
        $('.sentence-list-item').removeClass('active');
        var $activeItem = $('.sentence-list-item[data-index="' + index + '"]');
        $activeItem.addClass('active');

        if ($('#sentenceList').hasClass('show') && $activeItem.length) {
            var container = $('#sentenceListBody')[0];
            if (container) {
                var itemTop = $activeItem[0].offsetTop;
                container.scrollTop = itemTop - container.clientHeight / 2;
            }
        }
    }

    // ─────────────────────────────────────────
    //  无文档提示
    // ─────────────────────────────────────────
    function showNoDocAlert() {
        $('#loadingSpinner').addClass('d-none');
        $('#noDocAlert').removeClass('d-none');
    }

    // ─────────────────────────────────────────
    //  工具函数
    // ─────────────────────────────────────────
    function getUrlParam(name) {
        var url = window.location.search;
        var params = new URLSearchParams(url);
        return params.get(name);
    }

    function escapeHtml(str) {
        return $('<div>').text(str).html();
    }

    // 显示语音错误提示（带重试功能）
    function showSpeechErrorAlert(message) {
        console.log('[Alert] 显示语音错误提示:', message);
        
        // 创建或更新错误提示元素
        var $alert = $('#speechErrorAlert');
        if ($alert.length === 0) {
            $alert = $('<div id="speechErrorAlert" class="alert alert-warning alert-dismissible fade show" role="alert" style="position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 400px;">' +
                '<div class="d-flex justify-content-between align-items-start">' +
                '<div>' +
                '<strong><i class="fas fa-exclamation-triangle mr-2"></i>语音功能提示</strong><br>' +
                '<span id="speechErrorMessage">' + message + '</span>' +
                '</div>' +
                '<div class="ml-3">' +
                '<button id="retrySpeechBtn" class="btn btn-sm btn-outline-primary mr-2" title="重试朗读">' +
                '<i class="fas fa-redo"></i> 重试' +
                '</button>' +
                '<button type="button" class="close" data-dismiss="alert" aria-label="关闭">' +
                '<span aria-hidden="true">&times;</span>' +
                '</button>' +
                '</div>' +
                '</div>' +
                '</div>').appendTo('body');
            
            // 绑定重试按钮点击事件
            $alert.on('click', '#retrySpeechBtn', function(e) {
                e.preventDefault();
                console.log('[Alert] 用户点击重试按钮');
                
                // 关闭提示
                $alert.fadeOut(300, function() {
                    $(this).addClass('d-none');
                });
                
                // 重新尝试朗读当前句子
                setTimeout(function() {
                    if (!state.isSpeaking && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
                        console.log('[Alert] 开始重试朗读');
                        speakSentence(state.currentIndex);
                    } else {
                        console.log('[Alert] 当前正在朗读中，取消重试');
                    }
                }, 200);
            });
            
        } else {
            $('#speechErrorMessage').text(message);
            $alert.removeClass('d-none').show();
        }
        
        // 10秒后自动隐藏（给用户更多时间点击重试）
        setTimeout(function() {
            if ($alert.is(':visible')) {
                $alert.fadeOut(300, function() {
                    $(this).addClass('d-none');
                });
            }
        }, 10000);
    }

    // ─────────────────────────────────────────
    //  录音功能初始化
    // ─────────────────────────────────────────
    function initRecordingSystem() {
        console.log('[Recording] 初始化录音系统');
        if (initRecording()) {
            console.log('[Recording] 录音功能已准备就绪');
        } else {
            console.warn('[Recording] 录音功能初始化失败');
        }
    }
    
    // 文档加载完成后初始化录音
    $(document).ready(function() {
        initRecordingSystem();
    });

    // ─────────────────────────────────────────
    //  启动
    // ─────────────────────────────────────────
    init();
});
