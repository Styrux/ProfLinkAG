package com.proflink.user.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.proflink.common.exception.ForbiddenException;
import com.proflink.common.supabase.SupabaseRestRepository;
import com.proflink.user.AuthenticatedUser;
import com.proflink.user.SupabaseIdentityService;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MessageServiceTests {

    private static final String AUTHORIZATION = "Bearer access-token";
    private static final UUID SENDER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID RECIPIENT_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private SupabaseRestRepository supabase;

    @Mock
    private SupabaseIdentityService identityService;

    @InjectMocks
    private MessageService messageService;

    @BeforeEach
    void authenticateUser() {
        when(identityService.requireUser(AUTHORIZATION))
                .thenReturn(new AuthenticatedUser(SENDER_ID.toString(), "user", ""));
    }

    @Test
    void rejectsStartingConversationForNonItechUsers() {
        when(supabase.get(eq("/rest/v1/messages"), eq(AUTHORIZATION), anyMap()))
                .thenReturn(new ObjectMapper().createArrayNode());

        assertThatThrownBy(() -> messageService.sendMessage(
                AUTHORIZATION, new MessageRequest(RECIPIENT_ID, "Hello")))
                .isInstanceOf(ForbiddenException.class)
                .hasMessage("You can only reply to an existing conversation.");

        verify(supabase, never()).post(eq("/rest/v1/messages"), eq(AUTHORIZATION), anyMap());
    }

    @Test
    void insertsOnlyRecipientAndBodyWhenReplying() {
        when(supabase.get(eq("/rest/v1/messages"), eq(AUTHORIZATION), anyMap()))
                .thenReturn(new ObjectMapper().createArrayNode()
                        .add(new ObjectMapper().createObjectNode().put("id", "existing")));

        messageService.sendMessage(AUTHORIZATION, new MessageRequest(RECIPIENT_ID, " Hello "));

        verify(supabase).post(
                eq("/rest/v1/messages"),
                eq(AUTHORIZATION),
                eq(Map.of("recipient_id", RECIPIENT_ID, "body", "Hello")));
    }
}
