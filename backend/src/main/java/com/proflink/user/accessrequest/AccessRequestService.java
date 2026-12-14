package com.proflink.user.accessrequest;

import com.proflink.common.supabase.SupabaseRestRepository;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class AccessRequestService {

    private final SupabaseRestRepository supabase;

    public AccessRequestService(SupabaseRestRepository supabase) {
        this.supabase = supabase;
    }

    public void submit(AccessRequestSubmission request) {
        supabase.post(
                "/rest/v1/access_requests",
                null,
                Map.of(
                        "name", request.name().trim(),
                        "program", request.program().trim(),
                        "section", request.section().trim(),
                        "email", request.email().trim()));
    }
}
