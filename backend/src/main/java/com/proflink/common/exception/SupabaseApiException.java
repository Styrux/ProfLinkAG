package com.proflink.common.exception;

import org.springframework.http.HttpStatusCode;

public class SupabaseApiException extends RuntimeException {

    private final HttpStatusCode statusCode;

    public SupabaseApiException(HttpStatusCode statusCode, String message) {
        super(message);
        this.statusCode = statusCode;
    }

    public HttpStatusCode getStatusCode() {
        return statusCode;
    }
}
