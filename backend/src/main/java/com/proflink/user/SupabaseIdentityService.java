package com.proflink.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.proflink.common.exception.ForbiddenException;
import com.proflink.common.exception.UnauthorizedException;
import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class SupabaseIdentityService {

    private final SupabaseRestRepository supabase;

    public SupabaseIdentityService(SupabaseRestRepository supabase) {
        this.supabase = supabase;
    }

    public AuthenticatedUser requireUser(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new UnauthorizedException("A valid Supabase access token is required.");
        }

        JsonNode user = supabase.get("/auth/v1/user", authorization, Map.of());
        String id = user.path("id").asText("");
        if (id.isBlank()) {
            throw new UnauthorizedException("The Supabase access token is invalid.");
        }

        JsonNode metadata = user.path("app_metadata");
        return new AuthenticatedUser(
                id,
                metadata.path("role").asText(""),
                metadata.path("department").asText(""));
    }

    public AuthenticatedUser requireAdmin(String authorization) {
        AuthenticatedUser user = requireUser(authorization);
        if (!"admin".equals(user.role())) {
            throw new ForbiddenException("Administrator access is required.");
        }
        return user;
    }

    public AuthenticatedUser requireItechAdmin(String authorization) {
        AuthenticatedUser user = requireAdmin(authorization);
        if (!"ITECH".equals(user.department())) {
            throw new ForbiddenException("Only ITECH administrators can start new conversations.");
        }
        return user;
    }
}
