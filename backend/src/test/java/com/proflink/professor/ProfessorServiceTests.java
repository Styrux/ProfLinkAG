package com.proflink.professor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.Map;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ProfessorServiceTests {

    @Mock
    private SupabaseRestRepository supabase;

    @InjectMocks
    private ProfessorService professorService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void hidesContactValuesWithoutFieldConsent() throws Exception {
        when(supabase.get(anyString(), anyString(), anyMap()))
                .thenReturn(objectMapper.readTree("""
                        [{
                          "department_code":"ITECH",
                          "department_name":"Institute of Technology",
                          "college_department_id":4,
                          "college_department_name":"Information Technology",
                          "last_name":"Santos",
                          "given_names":"Alex",
                          "email":"alex@example.edu",
                          "email_consent":false,
                          "facebook":"https://facebook.example/alex",
                          "facebook_consent":true,
                          "linkedin":"https://linkedin.example/alex",
                          "linkedin_consent":false,
                          "phone":"09123456789",
                          "phone_consent":true
                        }]
                        """));

        List<ProfessorResponse> results = professorService.getProfessors("Bearer token");

        assertThat(results).singleElement().satisfies(professor -> {
            assertThat(professor.givenNames()).isEqualTo("Alex");
            assertThat(professor.lastName()).isEqualTo("Santos");
            assertThat(professor.email()).isNull();
            assertThat(professor.facebook()).isEqualTo("https://facebook.example/alex");
            assertThat(professor.linkedin()).isNull();
            assertThat(professor.phone()).isEqualTo("09123456789");
            assertThat(professor.phoneConsent()).isTrue();
        });
    }

    @Test
    void deletesProfessorByCollegeAndNameFields() {
        professorService.deleteProfessor("Bearer token", "CS", "Ada", "Lovelace");

        verify(supabase).delete(
                "/rest/v1/professors",
                "Bearer token",
                Map.of(
                        "department_code", "eq.CS",
                        "given_names", "eq.Ada",
                        "last_name", "eq.Lovelace"));
    }
}
