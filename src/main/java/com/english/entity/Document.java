package com.english.entity;

import java.util.List;

/**
 * 文档实体：保存解析后的文档信息及拆分的句子列表
 */
public class Document {

    private String id;
    private String fileName;
    private String originalText;
    private List<String> sentences;
    private long uploadTime;

    public Document() {}

    public Document(String id, String fileName, String originalText, List<String> sentences) {
        this.id = id;
        this.fileName = fileName;
        this.originalText = originalText;
        this.sentences = sentences;
        this.uploadTime = System.currentTimeMillis();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getOriginalText() { return originalText; }
    public void setOriginalText(String originalText) { this.originalText = originalText; }

    public List<String> getSentences() { return sentences; }
    public void setSentences(List<String> sentences) { this.sentences = sentences; }

    public long getUploadTime() { return uploadTime; }
    public void setUploadTime(long uploadTime) { this.uploadTime = uploadTime; }
}
