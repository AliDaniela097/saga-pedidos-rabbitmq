// Semana 10 — OpenTelemetry. Este archivo debe importarse como PRIMERA línea de main.ts,
// para que la auto-instrumentación enganche HTTP, Express y amqplib antes de que se carguen.
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'nestjs-notificaciones-service' }),
  traceExporter: new OTLPTraceExporter({
    // En local va a Jaeger; en otro entorno se puede cambiar sin tocar el código.
    url:
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
      'http://localhost:4318/v1/traces',
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();
