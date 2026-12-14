package com.proflink.professor;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateProfessorRequest(
        @NotBlank @Size(max = 200) String givenNames,
        @NotBlank @Size(max = 100) String lastName,
        @NotBlank @Size(max = 30) String departmentCode,
        @NotNull Long collegeDepartmentId,
        @Email @Size(max = 320) String email,
        @Size(max = 500) String facebook,
        @Size(max = 500) String linkedin,
        @Size(max = 50) String phone
) {
}
