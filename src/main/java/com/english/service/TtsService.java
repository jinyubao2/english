package com.english.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.sound.sampled.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * TTS（文字转语音）服务
 * 使用浏览器端 Web Speech API 实现朗读，后端提供句子文本接口
 * 同时提供 Google TTS 公共 API 作为音频文件生成方案（可选）
 */
@Service
public class TtsService {

    private static final Logger log = LoggerFactory.getLogger(TtsService.class);

    @Value("${app.audio.dir:D:/jinyubao/project/workbuddy/english/src/main/resources/audio}")
    private String audioDir;

    /**
     * 生成音频文件缓存路径（基于句子内容 hash）
     */
    public String getAudioFilePath(String sentence, int index) {
        String safeName = "sentence_" + index + "_" + Math.abs(sentence.hashCode()) + ".mp3";
        return Paths.get(audioDir, safeName).toString();
    }

    /**
     * 检查音频文件是否已缓存
     */
    public boolean isAudioCached(String filePath) {
        return new File(filePath).exists();
    }

    /**
     * 通过 Google TTS 公共接口下载音频文件
     * 注意：仅用于学习/演示用途
     */
    public boolean downloadGoogleTts(String text, String filePath) {
        try {
            // 确保目录存在
            File dir = new File(audioDir);
            if (!dir.exists()) {
                dir.mkdirs();
            }

            String encodedText = URLEncoder.encode(text, StandardCharsets.UTF_8.name());
            // Google TTS 公共端点（限制每次请求长度）
            String urlStr = "https://translate.google.com/translate_tts?ie=UTF-8&q="
                    + encodedText + "&tl=en&client=tw-ob";

            URL url = new URL(urlStr);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("User-Agent",
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);

            int responseCode = conn.getResponseCode();
            if (responseCode == 200) {
                try (InputStream is = conn.getInputStream();
                     FileOutputStream fos = new FileOutputStream(filePath)) {
                    byte[] buffer = new byte[4096];
                    int bytesRead;
                    while ((bytesRead = is.read(buffer)) != -1) {
                        fos.write(buffer, 0, bytesRead);
                    }
                }
                log.info("TTS 音频已生成: {}", filePath);
                return true;
            } else {
                log.warn("TTS 请求失败，状态码: {}", responseCode);
                return false;
            }
        } catch (Exception e) {
            log.error("TTS 生成音频失败: {}", e.getMessage());
            return false;
        }
    }

    /**
     * 获取音频文件目录
     */
    public String getAudioDir() {
        return audioDir;
    }

    /**
     * 获取音频文件名（不含路径）
     */
    public String getAudioFileName(String sentence, int index) {
        return "sentence_" + index + "_" + Math.abs(sentence.hashCode()) + ".mp3";
    }
}
