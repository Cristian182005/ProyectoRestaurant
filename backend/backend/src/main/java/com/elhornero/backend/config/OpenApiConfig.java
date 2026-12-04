package com.elhornero.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Configuracion de la documentacion OpenAPI (Swagger UI en /swagger-ui/index.html).
 * Define los datos generales de la API y el esquema de seguridad JWT para que el
 * boton "Authorize" permita probar los endpoints protegidos desde el navegador.
 */
@Configuration
public class OpenApiConfig {

	private static final String ESQUEMA_JWT = "bearerAuth";

	@Bean
	public OpenAPI apiElHornero() {
		return new OpenAPI()
				.info(new Info()
						.title("API El Hornero")
						.description("API REST del sistema de gestion del restaurante El Hornero: "
								+ "platos, categorias, pedidos, mesas, inventario, caja, "
								+ "comprobantes, clientes, proveedores y usuarios.")
						.version("1.0.0"))
				.addSecurityItem(new SecurityRequirement().addList(ESQUEMA_JWT))
				.components(new Components().addSecuritySchemes(ESQUEMA_JWT,
						new SecurityScheme()
								.name(ESQUEMA_JWT)
								.type(SecurityScheme.Type.HTTP)
								.scheme("bearer")
								.bearerFormat("JWT")
								.description("Pega el token obtenido en POST /api/auth/login")));
	}

}
