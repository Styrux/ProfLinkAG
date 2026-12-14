package com.proflink.academic;

import com.proflink.academic.college.CollegeResponse;
import com.proflink.academic.department.DepartmentResponse;
import com.proflink.user.SupabaseIdentityService;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class AcademicController {

    private final AcademicService academicService;
    private final SupabaseIdentityService identityService;

    public AcademicController(AcademicService academicService, SupabaseIdentityService identityService) {
        this.academicService = academicService;
        this.identityService = identityService;
    }

    @GetMapping("/colleges")
    public List<CollegeResponse> colleges(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        identityService.requireUser(authorization);
        return academicService.getColleges(authorization);
    }

    @GetMapping("/departments")
    public List<DepartmentResponse> departments(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        identityService.requireUser(authorization);
        return academicService.getDepartments(authorization);
    }
}
