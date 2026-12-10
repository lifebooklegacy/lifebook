import { Container, getContainer } from "@cloudflare/containers";

export class LifeBookContainer extends Container {
  defaultPort = 3000;
  sleepAfter = "15m";

  constructor(ctx: any, env: Record<string, any>) {
    super(ctx, env);
    this.envVars = {
      NODE_ENV: "production",
      PORT: "3000",
      ...Object.fromEntries(
        Object.entries(env).filter(([, v]) => typeof v === "string")
      ),
    };
  }
}

export default {
  async fetch(request: Request, env: any): Promise<Response> {
    const container = getContainer(env.LIFEBOOK_CONTAINER, "primary");
    return container.fetch(request);
  },
};
