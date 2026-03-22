package com.english.controller;

import com.english.entity.ApiResponse;
import com.english.entity.Document;
import com.english.service.DocumentStorageService;
import com.english.service.TtsService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.File;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * TTS 语音控制器：提供在线 TTS 合成和音频文件服务
 */
@RestController
@RequestMapping("/api/tts")
public class TtsController {

    private static final Logger log = LoggerFactory.getLogger(TtsController.class);

    @Autowired
    private TtsService ttsService;

    @Autowired
    private DocumentStorageService storageService;

    /**
     * 获取句子的 TTS 信息（供前端 Web Speech API 使用）
     * GET /api/tts/sentence?docId=xxx&index=0
     */
    @GetMapping("/sentence")
    public ApiResponse<?> getSentenceForTts(@RequestParam String docId,
                                             @RequestParam int index) {
        Document document = storageService.findById(docId);
        if (document == null) {
            return ApiResponse.error("文档不存在");
        }

        List<String> sentences = document.getSentences();
        if (index < 0 || index >= sentences.size()) {
            return ApiResponse.error("句子序号超出范围");
        }

        String sentence = sentences.get(index);
        String audioFileName = ttsService.getAudioFileName(sentence, index);
        String audioFilePath = ttsService.getAudioFilePath(sentence, index);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("index", index);
        result.put("total", sentences.size());
        result.put("sentence", sentence);
        result.put("hasPrev", index > 0);
        result.put("hasNext", index < sentences.size() - 1);

        // 检查是否有缓存的音频文件
        boolean hasCachedAudio = ttsService.isAudioCached(audioFilePath);
        result.put("hasCachedAudio", hasCachedAudio);
        if (hasCachedAudio) {
            result.put("audioUrl", "/audio/" + audioFileName);
        }

        return ApiResponse.ok(result);
    }

    /**
     * 下载并提供 TTS 音频文件
     * GET /api/tts/audio?docId=xxx&index=0
     */
    @GetMapping("/audio")
    public ResponseEntity<Resource> getAudio(@RequestParam String docId,
                                              @RequestParam int index) {
        Document document = storageService.findById(docId);
        if (document == null) {
            return ResponseEntity.notFound().build();
        }

        List<String> sentences = document.getSentences();
        if (index < 0 || index >= sentences.size()) {
            return ResponseEntity.badRequest().build();
        }

        String sentence = sentences.get(index);
        String audioFilePath = ttsService.getAudioFilePath(sentence, index);
        String audioFileName = ttsService.getAudioFileName(sentence, index);

        // 若没有缓存，尝试下载
        if (!ttsService.isAudioCached(audioFilePath)) {
            log.info("尝试下载 TTS 音频: index={}, sentence={}", index,
                    sentence.length() > 50 ? sentence.substring(0, 50) + "..." : sentence);
            boolean success = ttsService.downloadGoogleTts(sentence, audioFilePath);
            if (!success) {
                log.warn("TTS 音频下载失败，将使用前端 Web Speech API");
                return ResponseEntity.notFound().build();
            }
        }

        File audioFile = new File(audioFilePath);
        if (!audioFile.exists()) {
            return ResponseEntity.notFound().build();
        }

        Resource resource = new FileSystemResource(audioFile);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + audioFileName + "\"")
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .body(resource);
    }

    /**
     * 预检测 TTS 服务是否可用
     * GET /api/tts/check
     */
    @GetMapping("/check")
    public ApiResponse<?> checkTtsAvailable() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("webSpeechApiSupported", true); // 前端会检测
        result.put("message", "请使用浏览器内置 Web Speech API 进行朗读");
        return ApiResponse.ok(result);
    }
}
