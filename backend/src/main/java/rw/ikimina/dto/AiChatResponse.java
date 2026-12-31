package rw.ikimina.dto;

public class AiChatResponse {
    private String reply;
    private String provider;
    private String scope;

    public AiChatResponse() {}

    public AiChatResponse(String reply, String provider, String scope) {
        this.reply = reply;
        this.provider = provider;
        this.scope = scope;
    }

    public String getReply() { return reply; }
    public void setReply(String reply) { this.reply = reply; }

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }

    public String getScope() { return scope; }
    public void setScope(String scope) { this.scope = scope; }
}

