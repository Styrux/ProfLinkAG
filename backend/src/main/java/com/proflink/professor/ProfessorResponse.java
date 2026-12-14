package com.proflink.professor;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ProfessorResponse(
        String id,
        String name,
        String givenNames,
        String lastName,
        String collegeCode,
        String collegeName,
        Long departmentId,
        String departmentName,
        String office,
        String email,
        String facebook,
        String linkedin,
        String phone,
        @JsonProperty("phone_consent") boolean phoneConsent
) {
}
