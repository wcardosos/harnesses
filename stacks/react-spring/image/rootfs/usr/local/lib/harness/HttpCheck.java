import java.net.ProxySelector;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

// Usado pelo harness-doctor: confirma que a JVM sai pelo proxy da jaula.
// Uso: java HttpCheck.java <url>
public class HttpCheck {
    public static void main(String[] args) throws Exception {
        HttpClient client = HttpClient.newBuilder()
                .proxy(ProxySelector.getDefault())
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        HttpRequest req = HttpRequest.newBuilder(URI.create(args[0]))
                .timeout(Duration.ofSeconds(15)).GET().build();
        int status = client.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
        System.out.println("HTTP " + status);
        System.exit(status < 500 ? 0 : 1);
    }
}
