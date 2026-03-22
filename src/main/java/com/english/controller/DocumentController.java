package com.english.controller;

import com.english.entity.ApiResponse;
import com.english.entity.Document;
import com.english.service.DocumentParseService;
import com.english.service.DocumentStorageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

/**
 * 文档上传控制器：处理文件上传、文本解析、句子拆分
 */
@RestController
@RequestMapping("/api/document")
public class DocumentController {

    private static final Logger log = LoggerFactory.getLogger(DocumentController.class);

    @Autowired
    private DocumentParseService parseService;

    @Autowired
    private DocumentStorageService storageService;

    private String ss  = "";

    /**
     * 上传文档并解析句子
     * POST /api/document/upload
     */
    @PostMapping("/upload")
    public ApiResponse<?> uploadDocument(@RequestParam("file") MultipartFile file) {
        try {
            if (file.isEmpty()) {
                return ApiResponse.error("请选择要上传的文件");
            }

            String originalFilename = file.getOriginalFilename();
            log.info("接收到上传文件: {}, 大小: {} bytes", originalFilename, file.getSize());

            // 提取文本
            String text = parseService.extractText(file);
            if (text == null || text.trim().isEmpty()) {
                return ApiResponse.error("文档内容为空，请上传包含英文文本的文件");
            }

            // 拆分句子
            List<String> sentences = parseService.splitIntoSentences(text);
            if (sentences.isEmpty()) {
                return ApiResponse.error("无法从文档中拆分出有效句子");
            }

            // 生成文档 ID 并存储
            String docId = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            Document document = new Document(docId, originalFilename, text, sentences);
            storageService.save(document);

            log.info("文档解析完成: docId={}, 共 {} 句", docId, sentences.size());

            // 返回结果
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("docId", docId);
            result.put("fileName", originalFilename);
            result.put("totalSentences", sentences.size());
            result.put("sentences", sentences);

            return ApiResponse.ok("文档上传成功，共拆分 " + sentences.size() + " 个句子", result);

        } catch (IllegalArgumentException e) {
            log.warn("文件格式错误: {}", e.getMessage());
            return ApiResponse.error(e.getMessage());
        } catch (Exception e) {
            log.error("上传文档时发生错误", e);
            return ApiResponse.error("文档解析失败：" + e.getMessage());
        }
    }

    /**
     * 获取文档信息
     * GET /api/document/{docId}
     */
    @GetMapping("/{docId}")
    public ApiResponse<?> getDocument(@PathVariable String docId) {
        Document document = storageService.findById(docId);
        if (document == null) {
            return ApiResponse.error("文档不存在，请重新上传");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("docId", document.getId());
        result.put("fileName", document.getFileName());
        result.put("totalSentences", document.getSentences().size());
        result.put("sentences", document.getSentences());

        return ApiResponse.ok(result);
    }

    /**
     * 获取指定序号的句子
     * GET /api/document/{docId}/sentence/{index}
     */
    @GetMapping("/{docId}/sentence/{index}")
    public ApiResponse<?> getSentence(@PathVariable String docId,
                                       @PathVariable int index) {
        Document document = storageService.findById(docId);
        if (document == null) {
            return ApiResponse.error("文档不存在");
        }

        List<String> sentences = document.getSentences();
        if (index < 0 || index >= sentences.size()) {
            return ApiResponse.error("句子序号超出范围");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("index", index);
        result.put("total", sentences.size());
        result.put("sentence", sentences.get(index));
        result.put("hasPrev", index > 0);
        result.put("hasNext", index < sentences.size() - 1);

        return ApiResponse.ok(result);
    }

    /**
     * 获取所有已上传的文档列表
     * GET /api/document/list
     */
    @GetMapping("/list")
    public ApiResponse<?> listDocuments() {
        List<Map<String, Object>> list = new ArrayList<>();
        for (Document doc : storageService.findAll()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("docId", doc.getId());
            item.put("fileName", doc.getFileName());
            item.put("totalSentences", doc.getSentences().size());
            item.put("uploadTime", doc.getUploadTime());
            list.add(item);
        }
        return ApiResponse.ok(list);
    }
}
