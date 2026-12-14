package com.proflink.user.message;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;

public record ProfileResponse(UUID id, @JsonProperty("student_id") String studentId) {
}
