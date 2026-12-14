package com.proflink.office;

import com.fasterxml.jackson.annotation.JsonProperty;

public record DepartmentAdminResponse(
        String id,
        @JsonProperty("student_id") String studentId,
        String department
) {
}
