package com.proflink.user.message;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/messages")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @GetMapping
    public List<MessageResponse> list(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        return messageService.getMessages(authorization);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void send(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @Valid @RequestBody MessageRequest request) {
        messageService.sendMessage(authorization, request);
    }

    @GetMapping("/recipients")
    public List<ProfileResponse> recipients(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        return messageService.getRecipients(authorization);
    }

    @GetMapping("/unread-count")
    public UnreadCountResponse unreadCount(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        return messageService.getUnreadCount(authorization);
    }

    @PatchMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @RequestParam UUID senderId) {
        messageService.markThreadRead(authorization, senderId);
    }
}
