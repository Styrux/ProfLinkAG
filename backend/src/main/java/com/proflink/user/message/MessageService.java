package com.proflink.user.message;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.common.exception.ForbiddenException;
import com.proflink.common.supabase.SupabaseRestRepository;
import com.proflink.user.AuthenticatedUser;
import com.proflink.user.SupabaseIdentityService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

@Service
public class MessageService {

    private final SupabaseRestRepository supabase;
    private final SupabaseIdentityService identityService;

    public MessageService(SupabaseRestRepository supabase, SupabaseIdentityService identityService) {
        this.supabase = supabase;
        this.identityService = identityService;
    }

    public List<MessageResponse> getMessages(String authorization) {
        identityService.requireUser(authorization);
        JsonNode rows = supabase.get(
                "/rest/v1/messages",
                authorization,
                Map.of(
                        "select", "id,sender_id,recipient_id,body,created_at,read_at",
                        "order", "created_at.asc"));
        List<MessageResponse> messages = new ArrayList<>();
        rows.forEach(row -> messages.add(toMessage(row)));
        return messages;
    }

    public void sendMessage(String authorization, MessageRequest request) {
        AuthenticatedUser user = identityService.requireUser(authorization);
        if (request.recipientId().toString().equals(user.id())) {
            throw new ForbiddenException("You cannot send a message to yourself.");
        }
        if (!canStartConversation(user) && !hasConversation(authorization, user.id(), request.recipientId())) {
            throw new ForbiddenException("You can only reply to an existing conversation.");
        }

        supabase.post(
                "/rest/v1/messages",
                authorization,
                Map.of("recipient_id", request.recipientId(), "body", request.body().trim()));
    }

    private boolean hasConversation(String authorization, String userId, UUID recipientId) {
        String filter = "(and(sender_id.eq." + userId + ",recipient_id.eq." + recipientId
                + "),and(sender_id.eq." + recipientId + ",recipient_id.eq." + userId + "))";
        JsonNode rows = supabase.get(
                "/rest/v1/messages",
                authorization,
                Map.of("select", "id", "or", filter, "limit", "1"));
        return rows != null && rows.isArray() && !rows.isEmpty();
    }

    private static boolean canStartConversation(AuthenticatedUser user) {
        return "user".equals(user.role())
                || ("admin".equals(user.role()) && "ITECH".equals(user.department()));
    }

    public List<ProfileResponse> getRecipients(String authorization) {
        AuthenticatedUser user = identityService.requireUser(authorization);
        if (!canStartConversation(user)) {
            throw new ForbiddenException("You do not have permission to start new conversations.");
        }
        JsonNode rows = supabase.get(
                "/rest/v1/profiles",
                authorization,
                Map.of(
                        "select", "id,student_id",
                        "id", "neq." + user.id(),
                        "order", "student_id.asc"));
        List<ProfileResponse> profiles = new ArrayList<>();
        rows.forEach(row -> profiles.add(new ProfileResponse(
                UUID.fromString(row.path("id").asText()),
                row.path("student_id").isNull() ? null : row.path("student_id").asText())));
        return profiles;
    }

    public UnreadCountResponse getUnreadCount(String authorization) {
        AuthenticatedUser user = identityService.requireUser(authorization);
        ResponseEntity<JsonNode> response = supabase.getResponse(
                "/rest/v1/messages",
                authorization,
                Map.of(
                        "select", "id",
                        "recipient_id", "eq." + user.id(),
                        "read_at", "is.null"),
                Map.of(
                        "Prefer", "count=exact",
                        HttpHeaders.RANGE, "0-0"));
        String contentRange = response.getHeaders().getFirst("Content-Range");
        long count = 0;
        if (contentRange != null) {
            String total = contentRange.substring(contentRange.lastIndexOf('/') + 1);
            if (!"*".equals(total)) {
                count = Long.parseLong(total);
            }
        }
        return new UnreadCountResponse(count);
    }

    public void markThreadRead(String authorization, UUID senderId) {
        AuthenticatedUser user = identityService.requireUser(authorization);
        supabase.patch(
                "/rest/v1/messages",
                authorization,
                Map.of(
                        "recipient_id", "eq." + user.id(),
                        "sender_id", "eq." + senderId,
                        "read_at", "is.null"),
                Map.of("read_at", Instant.now().toString()));
    }

    private static MessageResponse toMessage(JsonNode row) {
        return new MessageResponse(
                row.path("id").asText(),
                uuid(row, "sender_id"),
                uuid(row, "recipient_id"),
                row.path("body").asText(),
                instant(row, "created_at"),
                instant(row, "read_at"));
    }

    private static UUID uuid(JsonNode row, String field) {
        return UUID.fromString(row.path(field).asText());
    }

    private static Instant instant(JsonNode row, String field) {
        JsonNode value = row.get(field);
        return value == null || value.isNull() ? null : Instant.parse(value.asText());
    }
}
