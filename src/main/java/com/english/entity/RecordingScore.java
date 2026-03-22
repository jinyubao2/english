package com.english.entity;

import java.time.LocalDateTime;

/**
 * 录音打分结果实体类
 */
public class RecordingScore {
    
    private String id;
    private String docId;          // 文档ID
    private int sentenceIndex;     // 句子序号
    private String sentenceText;   // 句子文本
    private double pronunciationScore;  // 发音分数 (0-100)
    private double fluencyScore;        // 流利度分数 (0-100)
    private double intonationScore;     // 语调分数 (0-100)
    private double overallScore;        // 综合分数 (0-100)
    private String audioFilePath;       // 音频文件路径
    private String feedback;            // 反馈建议
    private LocalDateTime recordedAt;   // 录音时间
    
    // 评分详情
    private int wordCount;              // 单词数量
    private int correctWords;           // 正确发音单词数
    private double speakingRate;        // 语速 (单词/分钟)
    private double averageVolume;       // 平均音量
    private double clarityScore;        // 清晰度分数
    
    // 构造函数
    public RecordingScore() {
        this.recordedAt = LocalDateTime.now();
    }
    
    public RecordingScore(String docId, int sentenceIndex, String sentenceText) {
        this();
        this.docId = docId;
        this.sentenceIndex = sentenceIndex;
        this.sentenceText = sentenceText;
    }
    
    // Getter和Setter方法
    public String getId() {
        return id;
    }
    
    public void setId(String id) {
        this.id = id;
    }
    
    public String getDocId() {
        return docId;
    }
    
    public void setDocId(String docId) {
        this.docId = docId;
    }
    
    public int getSentenceIndex() {
        return sentenceIndex;
    }
    
    public void setSentenceIndex(int sentenceIndex) {
        this.sentenceIndex = sentenceIndex;
    }
    
    public String getSentenceText() {
        return sentenceText;
    }
    
    public void setSentenceText(String sentenceText) {
        this.sentenceText = sentenceText;
    }
    
    public double getPronunciationScore() {
        return pronunciationScore;
    }
    
    public void setPronunciationScore(double pronunciationScore) {
        this.pronunciationScore = pronunciationScore;
    }
    
    public double getFluencyScore() {
        return fluencyScore;
    }
    
    public void setFluencyScore(double fluencyScore) {
        this.fluencyScore = fluencyScore;
    }
    
    public double getIntonationScore() {
        return intonationScore;
    }
    
    public void setIntonationScore(double intonationScore) {
        this.intonationScore = intonationScore;
    }
    
    public double getOverallScore() {
        return overallScore;
    }
    
    public void setOverallScore(double overallScore) {
        this.overallScore = overallScore;
    }
    
    public String getAudioFilePath() {
        return audioFilePath;
    }
    
    public void setAudioFilePath(String audioFilePath) {
        this.audioFilePath = audioFilePath;
    }
    
    public String getFeedback() {
        return feedback;
    }
    
    public void setFeedback(String feedback) {
        this.feedback = feedback;
    }
    
    public LocalDateTime getRecordedAt() {
        return recordedAt;
    }
    
    public void setRecordedAt(LocalDateTime recordedAt) {
        this.recordedAt = recordedAt;
    }
    
    public int getWordCount() {
        return wordCount;
    }
    
    public void setWordCount(int wordCount) {
        this.wordCount = wordCount;
    }
    
    public int getCorrectWords() {
        return correctWords;
    }
    
    public void setCorrectWords(int correctWords) {
        this.correctWords = correctWords;
    }
    
    public double getSpeakingRate() {
        return speakingRate;
    }
    
    public void setSpeakingRate(double speakingRate) {
        this.speakingRate = speakingRate;
    }
    
    public double getAverageVolume() {
        return averageVolume;
    }
    
    public void setAverageVolume(double averageVolume) {
        this.averageVolume = averageVolume;
    }
    
    public double getClarityScore() {
        return clarityScore;
    }
    
    public void setClarityScore(double clarityScore) {
        this.clarityScore = clarityScore;
    }
    
    /**
     * 计算综合分数（加权平均）
     */
    public void calculateOverallScore() {
        // 权重：发音40%，流利度30%，语调20%，清晰度10%
        this.overallScore = (pronunciationScore * 0.4) + 
                           (fluencyScore * 0.3) + 
                           (intonationScore * 0.2) + 
                           (clarityScore * 0.1);
        
        // 确保分数在0-100之间
        this.overallScore = Math.max(0, Math.min(100, this.overallScore));
    }
    
    /**
     * 获取分数等级
     */
    public String getScoreLevel() {
        if (overallScore >= 90) return "优秀";
        if (overallScore >= 80) return "良好";
        if (overallScore >= 70) return "中等";
        if (overallScore >= 60) return "及格";
        return "需要练习";
    }
    
    /**
     * 获取详细的反馈信息
     */
    public String getDetailedFeedback() {
        StringBuilder feedback = new StringBuilder();
        feedback.append("综合评分: ").append(String.format("%.1f", overallScore)).append("分 (").append(getScoreLevel()).append(")\n");
        
        if (pronunciationScore < 70) {
            feedback.append("- 发音需要改进，建议多听标准发音\n");
        } else if (pronunciationScore < 85) {
            feedback.append("- 发音不错，可以进一步提高\n");
        } else {
            feedback.append("- 发音很棒，继续保持！\n");
        }
        
        if (fluencyScore < 70) {
            feedback.append("- 流利度有待提高，尝试放慢语速\n");
        } else if (fluencyScore < 85) {
            feedback.append("- 流利度良好，可以更自然一些\n");
        } else {
            feedback.append("- 流利度非常好，非常自然！\n");
        }
        
        if (intonationScore < 70) {
            feedback.append("- 语调需要注意，英语语调很重要\n");
        } else if (intonationScore < 85) {
            feedback.append("- 语调不错，可以更丰富一些\n");
        } else {
            feedback.append("- 语调非常好，非常有英语感觉！\n");
        }
        
        if (wordCount > 0) {
            double accuracy = (double) correctWords / wordCount * 100;
            feedback.append("- 单词准确率: ").append(String.format("%.1f", accuracy)).append("%\n");
        }
        
        if (speakingRate > 0) {
            feedback.append("- 语速: ").append(String.format("%.0f", speakingRate)).append("单词/分钟\n");
        }
        
        return feedback.toString();
    }
    
    @Override
    public String toString() {
        return "RecordingScore{" +
                "id='" + id + '\'' +
                ", docId='" + docId + '\'' +
                ", sentenceIndex=" + sentenceIndex +
                ", overallScore=" + overallScore +
                ", recordedAt=" + recordedAt +
                '}';
    }
}