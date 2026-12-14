package com.proflink.common.supabase;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.common.exception.SupabaseApiException;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Repository;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriBuilder;

@Repository
public class SupabaseRestRepository {

    private final RestClient restClient;

    public SupabaseRestRepository(RestClient supabaseRestClient) {
        this.restClient = supabaseRestClient;
    }

    public JsonNode get(String path, String authorization, Map<String, String> queryParameters) {
        return getResponse(path, authorization, queryParameters, Map.of()).getBody();
    }

    public ResponseEntity<JsonNode> getResponse(
            String path,
            String authorization,
            Map<String, String> queryParameters,
            Map<String, String> headers) {
        try {
            return restClient.get()
                    .uri(uriBuilder -> buildUri(uriBuilder, path, queryParameters))
                    .headers(requestHeaders -> setHeaders(requestHeaders, authorization, headers))
                    .retrieve()
                    .toEntity(JsonNode.class);
        } catch (RestClientResponseException exception) {
            throw toSupabaseException(exception);
        }
    }

    public void post(String path, String authorization, Object body) {
        try {
            restClient.post()
                    .uri(path)
                    .headers(requestHeaders -> setHeaders(
                            requestHeaders, authorization, Map.of("Prefer", "return=minimal")))
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            throw toSupabaseException(exception);
        }
    }

    public void patch(String path, String authorization, Map<String, String> queryParameters, Object body) {
        try {
            restClient.patch()
                    .uri(uriBuilder -> buildUri(uriBuilder, path, queryParameters))
                    .headers(requestHeaders -> setHeaders(
                            requestHeaders, authorization, Map.of("Prefer", "return=minimal")))
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            throw toSupabaseException(exception);
        }
    }

    public void delete(String path, String authorization, Map<String, String> queryParameters) {
        try {
            restClient.delete()
                    .uri(uriBuilder -> buildUri(uriBuilder, path, queryParameters))
                    .headers(requestHeaders -> setHeaders(
                            requestHeaders, authorization, Map.of("Prefer", "return=minimal")))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            throw toSupabaseException(exception);
        }
    }

    public JsonNode postForJson(String path, String authorization, Object body) {
        try {
            return restClient.post()
                    .uri(path)
                    .headers(requestHeaders -> setHeaders(requestHeaders, authorization, Map.of()))
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            throw toSupabaseException(exception);
        }
    }

    private static java.net.URI buildUri(
            UriBuilder uriBuilder,
            String path,
            Map<String, String> queryParameters) {
        UriBuilder builder = uriBuilder.path(path);
        queryParameters.forEach(builder::queryParam);
        return builder.build();
    }

    private static void setHeaders(
            HttpHeaders requestHeaders,
            String authorization,
            Map<String, String> additionalHeaders) {
        if (authorization != null && !authorization.isBlank()) {
            requestHeaders.set(HttpHeaders.AUTHORIZATION, authorization);
        }
        additionalHeaders.forEach(requestHeaders::set);
    }

    private static SupabaseApiException toSupabaseException(RestClientResponseException exception) {
        String message = exception.getResponseBodyAsString();
        if (message.isBlank()) {
            message = "Supabase rejected the request.";
        }
        return new SupabaseApiException(exception.getStatusCode(), message);
    }
}
