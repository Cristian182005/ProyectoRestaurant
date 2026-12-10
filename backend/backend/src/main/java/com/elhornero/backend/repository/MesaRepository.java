package com.elhornero.backend.repository;

import com.elhornero.backend.entity.Mesa;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MesaRepository extends JpaRepository<Mesa, Integer> {

	List<Mesa> findByEstadoIgnoreCase(String estado);

	Optional<Mesa> findByNumero(Integer numero);

	boolean existsByNumero(Integer numero);

	boolean existsByNumeroAndIdNot(Integer numero, Integer id);

}
