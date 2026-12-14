package com.proflink.professor;

import com.proflink.user.SupabaseIdentityService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api/v1/professors")
public class ProfessorController {

    private final ProfessorService professorService;
    private final SupabaseIdentityService identityService;

    public ProfessorController(ProfessorService professorService, SupabaseIdentityService identityService) {
        this.professorService = professorService;
        this.identityService = identityService;
    }

    @GetMapping
    public List<ProfessorResponse> list(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        identityService.requireUser(authorization);
        return professorService.getProfessors(authorization);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void create(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @Valid @RequestBody CreateProfessorRequest request) {
        identityService.requireAdmin(authorization);
        professorService.createProfessor(authorization, request);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @RequestParam String departmentCode,
            @RequestParam String givenNames,
            @RequestParam String lastName) {
        identityService.requireAdmin(authorization);
        professorService.deleteProfessor(authorization, departmentCode, givenNames, lastName);
    }

}
