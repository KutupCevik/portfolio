export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== "/api/contact") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405
      });
    }

    if (request.headers.get("Origin") !== url.origin) {
      return new Response("Forbidden", { status: 403 });
    }

    try {
      const ip =
        request.headers.get("CF-Connecting-IP") || "unknown";

      const { success } = await env.CONTACT_LIMITER.limit({
        key: ip
      });

      if (!success) {
        return new Response("Too many requests", {
          status: 429
        });
      }

      const rawBody = await request.text();

      if (rawBody.length > 20000) {
        return new Response("Request too large", {
          status: 413
        });
      }

      const {
        name,
        email,
        message,
        legal,
        turnstileToken
      } = JSON.parse(rawBody);

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof message !== "string" ||
        !name.trim() ||
        !message.trim() ||
        name.length > 150 ||
        email.length > 254 ||
        message.length > 5000 ||
        !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
        legal !== true ||
        typeof turnstileToken !== "string" ||
        !turnstileToken ||
        turnstileToken.length > 2048
      ) {
        return new Response("Invalid form data", {
          status: 400
        });
      }

      if (!env.TURNSTILE_SECRET_KEY) {
        return new Response("Service unavailable", {
          status: 503
        });
      }

      const formData = new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: turnstileToken
      });

      if (ip !== "unknown") {
        formData.set("remoteip", ip);
      }

      const verification = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(10000)
        }
      );

      if (!verification.ok) {
        return new Response("Service unavailable", {
          status: 503
        });
      }

      const result = await verification.json();

      if (
        !result.success ||
        result.action !== "contact" ||
        ![
          "kutupcevik.de",
          "www.kutupcevik.de"
        ].includes(result.hostname)
      ) {
        return new Response("Security verification failed", {
          status: 403
        });
      }

      await env.EMAIL.send({
        from: "mail@kutupcevik.de",
        to: "kutup.cevik@outlook.com",
        replyTo: email,
        subject: "Neue Portfolio-Kontaktanfrage",
        text: `Name: ${name}\nE-Mail: ${email}\n\nNachricht:\n${message}`
      });

      return Response.json({ success: true });

    } catch (error) {
      console.error("Contact form processing failed");

      return Response.json(
        { success: false },
        { status: 500 }
      );
    }
  }
};