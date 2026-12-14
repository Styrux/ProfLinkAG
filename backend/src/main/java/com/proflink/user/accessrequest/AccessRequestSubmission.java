package com.proflink.user.accessrequest;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AccessRequestSubmission(
        @NotBlank @Size(max = 200) String name,
        @NotBlank @Size(max = 100) String program,
        @NotBlank @Size(max = 100) String section,
        @NotBlank @Email @Size(max = 320) String email
) {
}
