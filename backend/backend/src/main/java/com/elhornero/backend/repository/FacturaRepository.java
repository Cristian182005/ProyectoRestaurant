package com.elhornero.backend.repository;

import com.elhornero.backend.entity.Factura;
import java.time.LocalDate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FacturaRepository extends JpaRepository<Factura, Integer> {

	@Query("select count(f) from Factura f where f.comprobante.fechaEmision between :desde and :hasta")
	long contarEntreFechas(@Param("desde") LocalDate desde, @Param("hasta") LocalDate hasta);

}
