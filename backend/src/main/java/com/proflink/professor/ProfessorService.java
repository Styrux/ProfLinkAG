package com.proflink.professor;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class ProfessorService {

    private static final String PROFESSOR_COLUMNS =
            "department_code,department_name,college_department_id,college_department_name,"
                    + "last_name,given_names,email,email_consent,facebook,facebook_consent,"
                    + "linkedin,linkedin_consent,phone,phone_consent";

    private final SupabaseRestRepository supabase;

    public ProfessorService(SupabaseRestRepository supabase) {
        this.supabase = supabase;
    }

    public List<ProfessorResponse> getProfessors(String authorization) {
        JsonNode rows = supabase.get(
                "/rest/v1/public_professors",
                authorization,
                Map.of("select", PROFESSOR_COLUMNS, "order", "last_name.asc,given_names.asc"));
        List<ProfessorResponse> professors = new ArrayList<>();
        rows.forEach(row -> professors.add(toResponse(row)));
        return professors;
    }

    public void createProfessor(String authorization, CreateProfessorRequest request) {
        Map<String, Object> professor = new HashMap<>();
        professor.put("given_names", request.givenNames().trim());
        professor.put("last_name", request.lastName().trim());
        professor.put("department_code", request.departmentCode().trim());
        professor.put("college_department_id", request.collegeDepartmentId());
        professor.put("email", blankToNull(request.email()));
        professor.put("facebook", blankToNull(request.facebook()));
        professor.put("linkedin", blankToNull(request.linkedin()));
        professor.put("phone", blankToNull(request.phone()));
        professor.put("email_consent", false);
        professor.put("facebook_consent", false);
        professor.put("linkedin_consent", false);
        professor.put("phone_consent", blankToNull(request.phone()) != null);

        supabase.post("/rest/v1/professors", authorization, professor);
    }

    public void deleteProfessor(
            String authorization,
            String departmentCode,
            String givenNames,
            String lastName) {
        supabase.delete(
                "/rest/v1/professors",
                authorization,
                Map.of(
                        "department_code", "eq." + departmentCode.trim(),
                        "given_names", "eq." + givenNames.trim(),
                        "last_name", "eq." + lastName.trim()));
    }

    private static ProfessorResponse toResponse(JsonNode row) {
        String givenNames = text(row, "given_names");
        String lastName = text(row, "last_name");
        String departmentCode = text(row, "department_code");
        String professorId = String.join("-", departmentCode, lastName, givenNames);

        return new ProfessorResponse(
                professorId,
                (givenNames + " " + lastName).trim(),
                givenNames,
                lastName,
                departmentCode,
                text(row, "department_name"),
                number(row, "college_department_id"),
                text(row, "college_department_name"),
                null,
                consentedText(row, "email"),
                consentedText(row, "facebook"),
                consentedText(row, "linkedin"),
                consentedText(row, "phone"),
                row.path("phone_consent").asBoolean(false));
    }

    private static String consentedText(JsonNode row, String field) {
        return row.path(field + "_consent").asBoolean(false) ? text(row, field) : null;
    }

    private static String text(JsonNode row, String field) {
        JsonNode value = row.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private static Long number(JsonNode row, String field) {
        JsonNode value = row.get(field);
        return value == null || !value.isIntegralNumber() ? null : value.longValue();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
