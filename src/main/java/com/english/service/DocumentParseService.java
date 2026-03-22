package com.english.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 文档解析服务：支持 TXT、Word（docx）、PDF 文件的文本提取与句子拆分
 */
@Service
public class DocumentParseService {

    /**
     * 从上传文件中提取纯文本
     */
    public String extractText(MultipartFile file) throws IOException {
        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null) {
            throw new IllegalArgumentException("文件名不能为空");
        }

        String lowerName = originalFilename.toLowerCase();
        if (lowerName.endsWith(".txt")) {
            return extractFromTxt(file);
        } else if (lowerName.endsWith(".docx")) {
            return extractFromDocx(file);
        } else if (lowerName.endsWith(".doc")) {
            return extractFromDocx(file);
        } else if (lowerName.endsWith(".pdf")) {
            return extractFromPdf(file);
        } else {
            throw new IllegalArgumentException("不支持的文件格式，请上传 TXT、Word 或 PDF 文件");
        }
    }

    /**
     * 提取 TXT 文件文本
     */
    private String extractFromTxt(MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        // 尝试 UTF-8，失败则用 GBK
        try {
            String text = new String(bytes, StandardCharsets.UTF_8);
            if (text.contains("\uFFFD")) {
                text = new String(bytes, "GBK");
            }
            return text;
        } catch (Exception e) {
            return new String(bytes, "GBK");
        }
    }

    /**
     * 提取 Word（docx）文件文本
     */
    private String extractFromDocx(MultipartFile file) throws IOException {
        try (XWPFDocument document = new XWPFDocument(file.getInputStream())) {
            StringBuilder sb = new StringBuilder();
            for (XWPFParagraph paragraph : document.getParagraphs()) {
                String text = paragraph.getText().trim();
                if (!text.isEmpty()) {
                    sb.append(text).append(" ");
                }
            }
            return sb.toString().trim();
        }
    }

    /**
     * 提取 PDF 文件文本
     */
    private String extractFromPdf(MultipartFile file) throws IOException {
        try (PDDocument document = PDDocument.load(file.getInputStream())) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            return stripper.getText(document);
        }
    }

    /**
     * 将文本按句子拆分
     * 规则：以 . ! ? 结尾（后面跟空格或行尾），或以换行符分隔
     */
    public List<String> splitIntoSentences(String text) {
        List<String> sentences = new ArrayList<>();
        if (text == null || text.trim().isEmpty()) {
            return sentences;
        }

        // 标准化换行符
        text = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n");

        // 使用正则表达式按句子边界拆分
        // 匹配以 .!? 结尾，后跟空格或换行，或者单纯换行段落
        Pattern pattern = Pattern.compile(
            "[^.!?\\n]+(?:[.!?]+(?=[\\s\\n]|$)|\\n+|$)",
            Pattern.MULTILINE
        );

        Matcher matcher = pattern.matcher(text);
        while (matcher.find()) {
            String sentence = matcher.group().trim();
            // 过滤太短的句子（少于3个字符）
            if (sentence.length() >= 3) {
                // 进一步清理多余空白
                sentence = sentence.replaceAll("\\s+", " ").trim();
                if (!sentence.isEmpty()) {
                    sentences.add(sentence);
                }
            }
        }

        // 如果正则没有拆分出内容，按行分割兜底
        if (sentences.isEmpty()) {
            String[] lines = text.split("\\n+");
            for (String line : lines) {
                line = line.trim();
                if (line.length() >= 3) {
                    sentences.add(line);
                }
            }
        }

        return sentences;
    }
}
