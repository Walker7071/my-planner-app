package com.planner.backend.config;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.ShallowEtagHeaderFilter;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    /** Page addresses such as /tasks are handled by React Router, so they all serve index.html. */
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/{page:[a-z-]+}").setViewName("forward:/index.html");
    }

    /** The phone asks for everything once a minute; when nothing has changed the answer is empty. */
    @Bean
    FilterRegistrationBean<ShallowEtagHeaderFilter> listsOnlyWhenChanged() {
        ShallowEtagHeaderFilter filter = new ShallowEtagHeaderFilter();
        filter.setWriteWeakETag(true); // a strong one would switch the compression off
        FilterRegistrationBean<ShallowEtagHeaderFilter> registration = new FilterRegistrationBean<>(filter);
        registration.addUrlPatterns("/api/lists");
        return registration;
    }
}
