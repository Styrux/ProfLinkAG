package com.proflink.user.message;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record MessageRequest(
        @NotNull @JsonProperty("recipient_id") UUID recipientId,
        @NotBlank @Size(max = 2000) String body
) {
}
