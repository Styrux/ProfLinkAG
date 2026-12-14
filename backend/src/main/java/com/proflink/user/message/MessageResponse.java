package com.proflink.user.message;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;
import java.util.UUID;

public record MessageResponse(
        String id,
        @JsonProperty("sender_id") UUID senderId,
        @JsonProperty("recipient_id") UUID recipientId,
        String body,
        @JsonProperty("created_at") Instant createdAt,
        @JsonProperty("read_at") Instant readAt
) {
}
