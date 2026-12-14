package com.proflink.professor;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ProfessorServiceDeleteTests {

    @Mock
    private SupabaseRestRepository supabase;

    @InjectMocks
    private ProfessorService professorService;

    @Test
    void deletesProfessorByExactIdentity() {
        professorService.deleteProfessor(
                "Bearer admin-token",
                "CS",
                "Ada",
                "Lovelace");

        verify(supabase).delete(
                eq("/rest/v1/professors"),
                eq("Bearer admin-token"),
                eq(Map.of(
                        "department_code", "eq.CS",
                        "given_names", "eq.Ada",
                        "last_name", "eq.Lovelace")));
    }
}
