package com.elhornero.backend.config;

import com.elhornero.backend.entity.Boleta;
import com.elhornero.backend.entity.ClienteJuridico;
import com.elhornero.backend.entity.ClienteNatural;
import com.elhornero.backend.entity.Comprobante;
import com.elhornero.backend.entity.DetallePedido;
import com.elhornero.backend.entity.Empleado;
import com.elhornero.backend.entity.EstadoPedido;
import com.elhornero.backend.entity.Factura;
import com.elhornero.backend.entity.IngredientePlato;
import com.elhornero.backend.entity.Insumo;
import com.elhornero.backend.entity.Mesa;
import com.elhornero.backend.entity.Pedido;
import com.elhornero.backend.entity.Persona;
import com.elhornero.backend.entity.Plato;
import com.elhornero.backend.entity.Proveedor;
import com.elhornero.backend.entity.TipoPago;
import com.elhornero.backend.entity.Usuario;
import com.elhornero.backend.repository.BoletaRepository;
import com.elhornero.backend.repository.ClienteJuridicoRepository;
import com.elhornero.backend.repository.ClienteNaturalRepository;
import com.elhornero.backend.repository.ComprobanteRepository;
import com.elhornero.backend.repository.EmpleadoRepository;
import com.elhornero.backend.repository.FacturaRepository;
import com.elhornero.backend.repository.IngredientePlatoRepository;
import com.elhornero.backend.repository.InsumoRepository;
import com.elhornero.backend.repository.MesaRepository;
import com.elhornero.backend.repository.PedidoRepository;
import com.elhornero.backend.repository.PersonaRepository;
import com.elhornero.backend.repository.PlatoRepository;
import com.elhornero.backend.repository.ProveedorRepository;
import com.elhornero.backend.repository.UsuarioRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile({ "dev", "seed" })
public class DevDataSeeder implements CommandLineRunner {

	private record UsuarioSemilla(String email, String password, String nombre, String rol,
			String especialidad, String turno) {
	}

	private record PlatoSemilla(String nombre, String categoria, double precio, String imagen,
			int porciones, int minutos) {
	}

	private record InsumoSemilla(String nombre, double stockActual, double stockMinimo,
			String unidad, double costoUnitario) {
	}

	private record RecetaSemilla(String plato, String insumo, double cantidad) {
	}

	private record ClienteSemilla(String nombre, String tipoDocumento, String numeroDocumento,
			String email, String telefono, String direccion) {
	}

	private static final List<UsuarioSemilla> USUARIOS = List.of(
			new UsuarioSemilla("admin@elhornero.pe", "Admin123!", "Administrador", "ADMINISTRADOR",
					"Gerente", "TARDE"),
			new UsuarioSemilla("mozo@elhornero.pe", "Mozo123!", "Mozo", "MOZO", "Atencion de salon",
					"MANANA"),
			new UsuarioSemilla("cajero@elhornero.pe", "Cajero123!", "Cajero", "CAJERO", "Caja",
					"TARDE"));

	private static final List<PlatoSemilla> PLATOS = List.of(
			new PlatoSemilla("Lomo Saltado", "Platos principales", 38.0, "lomo-saltado.png", 2, 25),
			new PlatoSemilla("Ceviche Clasico", "Entradas", 32.0, "ceviche.png", 1, 15),
			new PlatoSemilla("Aji de Gallina", "Platos principales", 30.0, "aji-gallina.png", 1, 20),
			new PlatoSemilla("Anticuchos", "Entradas", 28.0, "anticuchos.png", 1, 30),
			new PlatoSemilla("Tres Leches", "Postres", 16.0, "tres-leches.png", 1, 10),
			new PlatoSemilla("Chicha Morada", "Bebidas", 9.0, "chicha-morada.png", 4, 30));

	private static final List<InsumoSemilla> INSUMOS = List.of(
			new InsumoSemilla("Lomo de res", 25.0, 5.0, "KG", 28.0),
			new InsumoSemilla("Pescado fresco", 18.0, 4.0, "KG", 22.0),
			new InsumoSemilla("Pollo", 20.0, 5.0, "KG", 12.5),
			new InsumoSemilla("Papas", 40.0, 10.0, "KG", 3.5),
			new InsumoSemilla("Cebolla", 30.0, 8.0, "KG", 4.2),
			new InsumoSemilla("Limones", 15.0, 3.0, "KG", 6.0),
			new InsumoSemilla("Maíz morado", 12.0, 3.0, "KG", 8.0),
			new InsumoSemilla("Azúcar blanca", 25.0, 5.0, "KG", 3.2),
			new InsumoSemilla("Leche evaporada", 30.0, 6.0, "L", 4.5),
			new InsumoSemilla("Huevos", 40.0, 12.0, "UND", 0.8),
			new InsumoSemilla("Queso parmesano", 8.0, 2.0, "KG", 32.0));

	private static final List<RecetaSemilla> RECETAS = List.of(
			new RecetaSemilla("Lomo Saltado", "Lomo de res", 0.4),
			new RecetaSemilla("Lomo Saltado", "Papas", 0.3),
			new RecetaSemilla("Lomo Saltado", "Cebolla", 0.2),
			new RecetaSemilla("Ceviche Clasico", "Pescado fresco", 0.5),
			new RecetaSemilla("Ceviche Clasico", "Limones", 0.3),
			new RecetaSemilla("Ceviche Clasico", "Cebolla", 0.1),
			new RecetaSemilla("Aji de Gallina", "Pollo", 0.4),
			new RecetaSemilla("Aji de Gallina", "Leche evaporada", 0.25),
			new RecetaSemilla("Aji de Gallina", "Queso parmesano", 0.05),
			new RecetaSemilla("Aji de Gallina", "Papas", 0.2),
			new RecetaSemilla("Aji de Gallina", "Azúcar blanca", 0.02),
			new RecetaSemilla("Anticuchos", "Lomo de res", 0.3),
			new RecetaSemilla("Anticuchos", "Papas", 0.2),
			new RecetaSemilla("Anticuchos", "Cebolla", 0.15),
			new RecetaSemilla("Tres Leches", "Limones", 0.1),
			new RecetaSemilla("Tres Leches", "Leche evaporada", 0.5),
			new RecetaSemilla("Tres Leches", "Huevos", 3.0),
			new RecetaSemilla("Tres Leches", "Azúcar blanca", 0.1),
			new RecetaSemilla("Chicha Morada", "Limones", 0.1),
			new RecetaSemilla("Chicha Morada", "Maíz morado", 0.15),
			new RecetaSemilla("Chicha Morada", "Azúcar blanca", 0.08));

	private static final List<ClienteSemilla> CLIENTES = List.of(
			new ClienteSemilla("Ana Torres", "DNI", "45678912", "ana.torres@correo.pe",
					"987654321", "Av. Lima 123"),
			new ClienteSemilla("Carlos Ruiz", "DNI", "78945612", "carlos.ruiz@correo.pe",
					"987654322", "Jr. Piura 456"),
			new ClienteSemilla("Distribuidora Sur SAC", "RUC", "20601234567",
					"contacto@distribuidorasur.pe", "987654323", "Av. Industrial 789"));

	// pedidos de los ultimos 6 dias: [hace 6, hace 5, hace 4, hace 3, hace 2, ayer]
	private static final int[] PEDIDOS_HISTORICOS = { 6, 5, 7, 4, 6, 5 };

	// pesos approx.: efectivo 40%, yape 30%, tarjeta 20%, plin/transferencia 10%
	private static final TipoPago[] TIPOS_PAGO_DEMO = { TipoPago.EFECTIVO, TipoPago.EFECTIVO,
			TipoPago.EFECTIVO, TipoPago.EFECTIVO, TipoPago.YAPE, TipoPago.YAPE, TipoPago.YAPE,
			TipoPago.TARJETA, TipoPago.TARJETA, TipoPago.PLIN, TipoPago.TRANSFERENCIA };

	private static final String DOCUMENTO_ANA = "45678912";
	private static final String DOCUMENTO_CARLOS = "78945612";
	private static final String RUC_DISTRIBUIDORA = "20601234567";

	private static final long SEMILLA_VENTAS = 20261210L;

	private final UsuarioRepository usuarioRepository;
	private final PersonaRepository personaRepository;
	private final EmpleadoRepository empleadoRepository;
	private final MesaRepository mesaRepository;
	private final PlatoRepository platoRepository;
	private final InsumoRepository insumoRepository;
	private final IngredientePlatoRepository ingredientePlatoRepository;
	private final ProveedorRepository proveedorRepository;
	private final ClienteNaturalRepository clienteNaturalRepository;
	private final ClienteJuridicoRepository clienteJuridicoRepository;
	private final PedidoRepository pedidoRepository;
	private final ComprobanteRepository comprobanteRepository;
	private final BoletaRepository boletaRepository;
	private final FacturaRepository facturaRepository;
	private final PasswordEncoder passwordEncoder;

	public DevDataSeeder(UsuarioRepository usuarioRepository, PersonaRepository personaRepository,
			EmpleadoRepository empleadoRepository, MesaRepository mesaRepository,
			PlatoRepository platoRepository, InsumoRepository insumoRepository,
			IngredientePlatoRepository ingredientePlatoRepository,
			ProveedorRepository proveedorRepository,
			ClienteNaturalRepository clienteNaturalRepository,
			ClienteJuridicoRepository clienteJuridicoRepository, PedidoRepository pedidoRepository,
			ComprobanteRepository comprobanteRepository, BoletaRepository boletaRepository,
			FacturaRepository facturaRepository, PasswordEncoder passwordEncoder) {
		this.usuarioRepository = usuarioRepository;
		this.personaRepository = personaRepository;
		this.empleadoRepository = empleadoRepository;
		this.mesaRepository = mesaRepository;
		this.platoRepository = platoRepository;
		this.insumoRepository = insumoRepository;
		this.ingredientePlatoRepository = ingredientePlatoRepository;
		this.proveedorRepository = proveedorRepository;
		this.clienteNaturalRepository = clienteNaturalRepository;
		this.clienteJuridicoRepository = clienteJuridicoRepository;
		this.pedidoRepository = pedidoRepository;
		this.comprobanteRepository = comprobanteRepository;
		this.boletaRepository = boletaRepository;
		this.facturaRepository = facturaRepository;
		this.passwordEncoder = passwordEncoder;
	}

	@Override
	@Transactional
	public void run(String... args) {
		sembrarUsuarios();
		sembrarMesas();
		Map<String, Plato> platos = sembrarPlatos();
		Map<String, Insumo> insumos = sembrarInsumos();
		sembrarRecetas(platos, insumos);
		sembrarProveedor();
		sembrarClientes();
		sembrarVentasDemo(platos);
	}

	private void sembrarUsuarios() {
		for (UsuarioSemilla semilla : USUARIOS) {
			Usuario usuario = usuarioRepository.findByPersonaEmailIgnoreCase(semilla.email())
					.orElse(null);
			// Si el usuario ya existe no se duplica ni se tocan su contraseña, nombre o rol:
			// el administrador puede cambiarlos desde el modulo de gestion sin que el
			// arranque en desarrollo los revierta.
			if (usuario == null) {
				Persona persona = new Persona();
				persona.setEmail(semilla.email());
				persona.setNombre(semilla.nombre());
				persona.setRol(semilla.rol());
				persona.setTelefono("999888777");
				persona.setDireccion("Av. El Hornero 123");
				usuario = new Usuario();
				usuario.setPersona(persona);
				persona.setUsuario(usuario);
				usuario.setPassword(passwordEncoder.encode(semilla.password()));
				usuario = usuarioRepository.save(usuario);
			}
			Persona persona = usuario.getPersona();
			Integer personaId = persona.getId();
			if (empleadoRepository.findById(personaId).isEmpty()) {
				Empleado empleado = new Empleado();
				empleado.setId(personaId);
				empleado.setEspecialidad(semilla.especialidad());
				empleado.setTurno(semilla.turno());
				empleado.setTipoContrato("PERMANENTE");
				empleado.setFechaIngreso(LocalDate.now());
				empleadoRepository.save(empleado);
			}
		}
	}

	private static final int[] CAPACIDADES_MESAS = { 4, 2, 4, 6, 4, 4, 6, 2, 4, 4, 2, 8, 4, 4, 2, 6, 4,
			4, 6, 2, 8, 10, 8, 12 };

	private void sembrarMesas() {
		for (int numero = 1; numero <= CAPACIDADES_MESAS.length; numero++) {
			Mesa mesa = mesaRepository.findByNumero(numero).orElse(null);
			if (mesa == null) {
				mesa = new Mesa();
				mesa.setNumero(numero);
				mesa.setCapacidad(CAPACIDADES_MESAS[numero - 1]);
				mesa.setEstado("LIBRE");
				mesa.setZona(zonaDeMesa(numero));
				mesaRepository.save(mesa);
			} else if (mesa.getZona() == null || mesa.getZona().isBlank()) {
				mesa.setZona(zonaDeMesa(numero));
				mesaRepository.save(mesa);
			}
		}
	}

	private String zonaDeMesa(int numero) {
		if (numero <= 12) {
			return "principal";
		}
		if (numero <= 20) {
			return "terraza";
		}
		return "privado";
	}

	private Map<String, Plato> sembrarPlatos() {
		Map<String, Plato> platos = new LinkedHashMap<>();
		for (PlatoSemilla semilla : PLATOS) {
			Plato plato = platoRepository.findByNombreIgnoreCase(semilla.nombre()).orElse(null);
			if (plato == null) {
				plato = new Plato();
				plato.setNombre(semilla.nombre());
				plato.setDescripcion("Plato de la carta de El Hornero");
				plato.setCategoria(semilla.categoria());
				plato.setPrecio(semilla.precio());
				plato.setImagen(semilla.imagen());
				plato.setActivo(true);
				plato = platoRepository.save(plato);
				// El codigo se genera con el id: PL-001, PL-002, ...
				plato.setCodigo(codigoDePlato(plato));
				plato.setPorciones(semilla.porciones());
				plato.setMinutosPreparacion(semilla.minutos());
				plato = platoRepository.save(plato);
			} else {
				boolean cambio = false;
				if (plato.getCodigo() == null || plato.getCodigo().isBlank()) {
					plato.setCodigo(codigoDePlato(plato));
					cambio = true;
				}
				if (plato.getPorciones() == null) {
					plato.setPorciones(semilla.porciones());
					cambio = true;
				}
				if (plato.getMinutosPreparacion() == null) {
					plato.setMinutosPreparacion(semilla.minutos());
					cambio = true;
				}
				if (!Boolean.TRUE.equals(plato.getActivo())) {
					plato.setActivo(true);
					cambio = true;
				}
				if (cambio) {
					plato = platoRepository.save(plato);
				}
			}
			platos.put(semilla.nombre(), plato);
		}
		return platos;
	}

	private String codigoDePlato(Plato plato) {
		return String.format("PL-%03d", plato.getId());
	}

	private Map<String, Insumo> sembrarInsumos() {
		Map<String, Insumo> insumos = new LinkedHashMap<>();
		for (InsumoSemilla semilla : INSUMOS) {
			Insumo insumo = insumoRepository.findByNombreIgnoreCase(semilla.nombre()).orElse(null);
			if (insumo == null) {
				insumo = new Insumo();
				insumo.setNombre(semilla.nombre());
				insumo.setDescripcion("Insumo para la carta de El Hornero");
				insumo.setStockActual(semilla.stockActual());
				insumo.setStockMinimo(semilla.stockMinimo());
				insumo.setUnidadMedida(semilla.unidad());
				insumo.setCostoUnitario(semilla.costoUnitario());
				insumo.setImagen("insumo.png");
				insumo = insumoRepository.save(insumo);
			} else if (insumo.getCostoUnitario() == null) {
				insumo.setCostoUnitario(semilla.costoUnitario());
				insumo = insumoRepository.save(insumo);
			}
			insumos.put(semilla.nombre(), insumo);
		}
		return insumos;
	}

	private void sembrarRecetas(Map<String, Plato> platos, Map<String, Insumo> insumos) {
		for (RecetaSemilla semilla : RECETAS) {
			Plato plato = platos.get(semilla.plato());
			Insumo insumo = insumos.get(semilla.insumo());
			if (ingredientePlatoRepository.findByPlatoIdAndInsumoId(plato.getId(), insumo.getId())
					.isPresent()) {
				continue;
			}
			IngredientePlato ingrediente = new IngredientePlato();
			ingrediente.setPlato(plato);
			ingrediente.setInsumo(insumo);
			ingrediente.setCantidadRequerida(semilla.cantidad());
			ingredientePlatoRepository.save(ingrediente);
		}
	}

	private void sembrarProveedor() {
		if (proveedorRepository.findByRucIgnoreCase("20601234567").isPresent()) {
			return;
		}
		Proveedor proveedor = new Proveedor();
		proveedor.setNombre("Distribuidora El Hornero SAC");
		proveedor.setRuc("20601234567");
		proveedor.setEmail("ventas@distribuidoraelhornero.pe");
		proveedor.setTelefono("999111222");
		proveedor.setDireccion("Av. Mayorista 456");
		proveedor.setFechaRegistro(LocalDate.now());
		proveedorRepository.save(proveedor);
	}

	private void sembrarClientes() {
		for (ClienteSemilla semilla : CLIENTES) {
			if (personaRepository.existsByNumeroDocumentoIgnoreCase(semilla.numeroDocumento())) {
				continue;
			}
			Persona persona = new Persona();
			persona.setNombre(semilla.nombre());
			persona.setTipoDocumento(semilla.tipoDocumento());
			persona.setNumeroDocumento(semilla.numeroDocumento());
			persona.setEmail(semilla.email());
			persona.setTelefono(semilla.telefono());
			persona.setDireccion(semilla.direccion());
			persona.setRol("RUC".equals(semilla.tipoDocumento()) ? "CLIENTE_JURIDICO"
					: "CLIENTE_NATURAL");
			Persona guardada = personaRepository.save(persona);
			if ("RUC".equals(semilla.tipoDocumento())) {
				ClienteJuridico cliente = new ClienteJuridico();
				cliente.setId(guardada.getId());
				cliente.setFechaRegistro(LocalDate.now());
				clienteJuridicoRepository.save(cliente);
			} else {
				ClienteNatural cliente = new ClienteNatural();
				cliente.setId(guardada.getId());
				cliente.setFechaRegistro(LocalDate.now());
				clienteNaturalRepository.save(cliente);
			}
		}
	}

	/**
	 * Ventas de demostracion para que Dashboard, Caja y Reportes arranquen con
	 * numeros reales: pedidos cobrados de los ultimos 6 dias (historico) y del dia
	 * de hoy. Idempotente: si ya existe al menos un pedido o un comprobante no se
	 * vuelve a sembrar.
	 */
	private void sembrarVentasDemo(Map<String, Plato> platos) {
		if (pedidoRepository.count() > 0 || comprobanteRepository.count() > 0) {
			return;
		}
		Empleado mozo = empleadoDe("mozo@elhornero.pe");
		Empleado cajero = empleadoDe("cajero@elhornero.pe");
		List<Mesa> mesas = new ArrayList<>(mesaRepository.findAll());
		mesas.sort((a, b) -> Integer.compare(a.getNumero(), b.getNumero()));
		List<ClienteNatural> naturales = clientesNaturales();
		ClienteJuridico distribuidora = clienteJuridico(RUC_DISTRIBUIDORA);
		List<Plato> carta = new ArrayList<>(platos.values());
		if (mozo == null || cajero == null || mesas.size() < 12 || naturales.isEmpty()
				|| distribuidora == null || carta.isEmpty()) {
			return;
		}

		Random random = new Random(SEMILLA_VENTAS);
		LocalDate hoy = LocalDate.now();
		int emitidos = 0;

		// historico: hace 6 dias hasta ayer, todos cobrados salvo uno cancelado
		for (int diaAtras = 6; diaAtras >= 1; diaAtras--) {
			LocalDate fecha = hoy.minusDays(diaAtras);
			int cantidad = PEDIDOS_HISTORICOS[6 - diaAtras];
			for (int indice = 0; indice < cantidad; indice++) {
				LocalDateTime hora = fecha.atTime(12 + random.nextInt(10), random.nextInt(60));
				boolean cancelado = diaAtras == 3 && indice == cantidad - 1;
				Pedido pedido = guardarPedidoDemo(carta, mesas.get(random.nextInt(mesas.size())),
						mozo, hora, cancelado ? EstadoPedido.CANCELADO : EstadoPedido.ENTREGADO,
						random);
				if (cancelado) {
					continue;
				}
				TipoPago tipoPago = TIPOS_PAGO_DEMO[random.nextInt(TIPOS_PAGO_DEMO.length)];
				boolean esFactura = emitidos % 5 == 4;
				ClienteNatural natural = naturales.get(emitidos % naturales.size());
				guardarComprobanteDemo(pedido, cajero, hora.plusMinutes(15 + random.nextInt(30)),
						tipoPago, esFactura, natural, distribuidora);
				emitidos++;
			}
		}

		// hoy: tres cobrados (dashboard), uno entregado sin cobrar (se cobra en vivo
		// desde Caja y ventas) y uno en preparacion (mesa ocupada en el salon)
		LocalDateTime ahora = LocalDateTime.now();
		TipoPago[] pagosHoy = { TipoPago.EFECTIVO, TipoPago.YAPE, TipoPago.TARJETA };
		int[] mesasCobradas = { 4, 7, 11 }; // indices sobre la lista ordenada: mesas 5, 8 y 12
		for (int i = 0; i < pagosHoy.length; i++) {
			LocalDateTime hora = ahora.minusMinutes(90 - i * 35);
			Pedido pedido = guardarPedidoDemo(carta, mesas.get(mesasCobradas[i]), mozo, hora,
					EstadoPedido.ENTREGADO, random);
			guardarComprobanteDemo(pedido, cajero, hora.plusMinutes(20), pagosHoy[i], i == 2,
					naturales.get(i % naturales.size()), distribuidora);
		}
		guardarPedidoDemo(carta, mesas.get(0), mozo, ahora.minusMinutes(40),
				EstadoPedido.ENTREGADO, random);
		guardarPedidoDemo(carta, mesas.get(2), mozo, ahora.minusMinutes(15),
				EstadoPedido.EN_PREPARACION, random);
	}

	private Pedido guardarPedidoDemo(List<Plato> carta, Mesa mesa, Empleado mozo,
			LocalDateTime hora, EstadoPedido estado, Random random) {
		Pedido pedido = new Pedido();
		pedido.setEstado(estado);
		pedido.setHoraTomadaDelPedido(hora);
		pedido.setMesa(mesa);
		pedido.setEmpleado(mozo);
		List<Plato> barajados = new ArrayList<>(carta);
		Collections.shuffle(barajados, random);
		int lineas = 1 + random.nextInt(3);
		for (int i = 0; i < lineas; i++) {
			Plato plato = barajados.get(i);
			DetallePedido detalle = new DetallePedido();
			detalle.setPlato(plato);
			detalle.setCantidad(1 + random.nextInt(2));
			detalle.setPrecioUnitario(plato.getPrecio());
			pedido.agregarDetalle(detalle);
		}
		return pedidoRepository.save(pedido);
	}

	private void guardarComprobanteDemo(Pedido pedido, Empleado cajero, LocalDateTime hora,
			TipoPago tipoPago, boolean esFactura, ClienteNatural natural,
			ClienteJuridico juridico) {
		double total = redondear(
				pedido.getDetalles().stream().mapToDouble(DetallePedido::getSubtotal).sum());
		double gravado = redondear(total / 1.18);
		double igv = redondear(total - gravado);
		double montoRecibido = tipoPago == TipoPago.EFECTIVO ? Math.ceil(total / 10.0) * 10.0
				: total;

		Comprobante comprobante = new Comprobante();
		comprobante.setFechaEmision(hora.toLocalDate());
		comprobante.setHoraEmision(hora.toLocalTime().withNano(0));
		comprobante.setGravado(gravado);
		comprobante.setIgv(igv);
		comprobante.setPrecioTotal(total);
		comprobante.setTipoPago(tipoPago);
		comprobante.setMontoRecibido(montoRecibido);
		comprobante.setVueltoPago(redondear(montoRecibido - total));
		comprobante.setCajero(cajero);
		comprobante.setPedido(pedido);
		Comprobante guardado = comprobanteRepository.save(comprobante);

		if (esFactura) {
			Factura factura = new Factura();
			factura.setComprobante(guardado);
			factura.setClienteJuridico(juridico);
			facturaRepository.save(factura);
		} else {
			Boleta boleta = new Boleta();
			boleta.setComprobante(guardado);
			boleta.setClienteNatural(natural);
			boletaRepository.save(boleta);
		}
	}

	private Empleado empleadoDe(String email) {
		return usuarioRepository.findByPersonaEmailIgnoreCase(email)
				.flatMap(usuario -> empleadoRepository.findById(usuario.getPersona().getId()))
				.orElse(null);
	}

	private List<ClienteNatural> clientesNaturales() {
		List<ClienteNatural> naturales = new ArrayList<>();
		for (String documento : List.of(DOCUMENTO_ANA, DOCUMENTO_CARLOS)) {
			personaRepository.findByNumeroDocumentoIgnoreCase(documento)
					.flatMap(persona -> clienteNaturalRepository.findById(persona.getId()))
					.ifPresent(naturales::add);
		}
		return naturales;
	}

	private ClienteJuridico clienteJuridico(String numeroDocumento) {
		return personaRepository.findByNumeroDocumentoIgnoreCase(numeroDocumento)
				.flatMap(persona -> clienteJuridicoRepository.findById(persona.getId()))
				.orElse(null);
	}

	private double redondear(double valor) {
		return BigDecimal.valueOf(valor).setScale(2, RoundingMode.HALF_UP).doubleValue();
	}

}
