package com.proflink.academic;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.academic.college.CollegeResponse;
import com.proflink.academic.department.DepartmentResponse;
import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class AcademicService {

    private final SupabaseRestRepository supabase;

    public AcademicService(SupabaseRestRepository supabase) {
        this.supabase = supabase;
    }

    public List<CollegeResponse> getColleges(String authorization) {
        JsonNode rows = supabase.get(
                "/rest/v1/colleges",
                authorization,
                Map.of("select", "code,name", "order", "name.asc"));
        List<CollegeResponse> colleges = new ArrayList<>();
        rows.forEach(row -> colleges.add(new CollegeResponse(
                row.path("code").asText(),
                row.path("name").asText())));
        return colleges;
    }

    public List<DepartmentResponse> getDepartments(String authorization) {
        JsonNode rows = supabase.get(
                "/rest/v1/college_departments",
                authorization,
                Map.of("select", "id,college_code,name", "order", "name.asc"));
        List<DepartmentResponse> departments = new ArrayList<>();
        rows.forEach(row -> departments.add(new DepartmentResponse(
                row.path("id").isIntegralNumber() ? row.path("id").longValue() : null,
                row.path("college_code").asText(),
                row.path("name").asText())));
        return departments;
    }
}
