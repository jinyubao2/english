package com.english.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * 页面路由控制器：处理 Thymeleaf 模板页面的路由
 */
@Controller
public class PageController {

    /**
     * 首页 / 文档上传页
     */
    @GetMapping("/")
    public String index() {
        return "index";
    }

    /**
     * 学习模式页面
     */
    @GetMapping("/learn")
    public String learnPage(@RequestParam(required = false) String docId,
                            org.springframework.ui.Model model) {
        if (docId != null) {
            model.addAttribute("docId", docId);
        }
        return "learn";
    }
}
