import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { setupApp } from "./setup";

async function bootstrap() {
  const app = setupApp(await NestFactory.create(AppModule));
  app.enableCors({ origin: (process.env.WEB_ORIGIN ?? "http://localhost:3100").split(","), credentials: true });
  app.enableShutdownHooks();

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("JobPilot API").setDescription("Job search copilot: applications, AI matching, cover letters").setVersion("0.1").addBearerAuth().build(),
  );
  SwaggerModule.setup("api/docs", app, doc);

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`JobPilot API → http://localhost:${port}/api  ·  docs → /api/docs`);
}
bootstrap();
