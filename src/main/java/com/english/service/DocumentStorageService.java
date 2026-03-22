package com.english.service;

import com.english.entity.Document;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 文档存储服务：使用内存 Map 存储已解析的文档（支持多文档管理）
 */
@Service
public class DocumentStorageService {

    // 使用 LinkedHashMap 保持插入顺序，按文档 ID 存储
    private final Map<String, Document> documentMap = new LinkedHashMap<>();

    public void save(Document document) {
        documentMap.put(document.getId(), document);
    }

    public Document findById(String id) {
        return documentMap.get(id);
    }

    public Collection<Document> findAll() {
        return documentMap.values();
    }

    public boolean exists(String id) {
        return documentMap.containsKey(id);
    }

    public void delete(String id) {
        documentMap.remove(id);
    }

    public int count() {
        return documentMap.size();
    }
}
