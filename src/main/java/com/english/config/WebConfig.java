package com.english.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Web MVC 配置：配置静态资源映射（含音频文件目录）
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.audio.dir:D:/jinyubao/project/workbuddy/english/src/main/resources/audio}")
    private String audioDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // 将 /audio/** 映射到磁盘上的音频目录
        registry.addResourceHandler("/audio/**")
                .addResourceLocations("file:" + audioDir + "/");

        // 静态资源
        registry.addResourceHandler("/static/**")
                .addResourceLocations("classpath:/static/");
    }
}
