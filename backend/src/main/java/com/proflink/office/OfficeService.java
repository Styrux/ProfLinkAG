package com.proflink.office;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class OfficeService {

    private final SupabaseRestRepository supabase;

    public OfficeService(SupabaseRestRepository supabase) {
        this.supabase = supabase;
    }

    public List<DepartmentAdminResponse> getDepartmentAdmins(String authorization) {
        JsonNode rows = supabase.postForJson(
                "/rest/v1/rpc/get_department_admins",
                authorization,
                Map.of());
        List<DepartmentAdminResponse> admins = new ArrayList<>();
        rows.forEach(row -> admins.add(new DepartmentAdminResponse(
                row.path("id").asText(),
                row.path("student_id").isNull() ? null : row.path("student_id").asText(),
                row.path("department").asText())));
        return admins;
    }
}
