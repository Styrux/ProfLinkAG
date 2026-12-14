package com.proflink.office;

import com.proflink.user.SupabaseIdentityService;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/offices")
public class OfficeController {

    private final OfficeService officeService;
    private final SupabaseIdentityService identityService;

    public OfficeController(OfficeService officeService, SupabaseIdentityService identityService) {
        this.officeService = officeService;
        this.identityService = identityService;
    }

    @GetMapping("/department-admins")
    public List<DepartmentAdminResponse> getDepartmentAdmins(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        identityService.requireUser(authorization);
        return officeService.getDepartmentAdmins(authorization);
    }
}
