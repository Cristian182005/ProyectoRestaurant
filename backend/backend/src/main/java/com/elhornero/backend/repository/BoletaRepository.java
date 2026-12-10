package com.elhornero.backend.repository;

import com.elhornero.backend.entity.Boleta;
import java.time.LocalDate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BoletaRepository extends JpaRepository<Boleta, Integer> {

	@Query("select count(b) from Boleta b where b.comprobante.fechaEmision between :desde and :hasta")
	long contarEntreFechas(@Param("desde") LocalDate desde, @Param("hasta") LocalDate hasta);

}
