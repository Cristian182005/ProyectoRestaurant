package com.elhornero.backend.dto;

import com.elhornero.backend.entity.TipoPago;
import java.time.LocalDate;
import java.util.List;

public record ReporteVentasResponse(LocalDate desde, LocalDate hasta, double ventasNetas,
		int comprobantes, double ticketPromedio, double costoInsumos, double utilidadBruta,
		long boletas, long facturas, List<VentaHoraResponse> ventasPorHora,
		List<VentaMetodoResponse> porTipoPago, List<PlatoVendidoResponse> topPlatos) {

	public record VentaHoraResponse(int hora, double total) {
	}

	public record VentaMetodoResponse(TipoPago tipoPago, double total, int comprobantes) {
	}

	public record PlatoVendidoResponse(Integer id, String nombre, int unidades, double venta,
			double costo, double margen) {
	}

}
