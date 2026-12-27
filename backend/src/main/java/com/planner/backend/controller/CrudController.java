package com.planner.backend.controller;

import com.planner.backend.model.BaseEntity;
import com.planner.backend.phone.Changes;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

/** List / create / replace / delete, shared by every simple resource. */
public abstract class CrudController<T extends BaseEntity> {

    protected final JpaRepository<T, Long> repository;
    @Autowired
    protected Changes changes;

    protected CrudController(JpaRepository<T, Long> repository) {
        this.repository = repository;
    }

    /** Last chance to adjust an entity before it is stored; {@code existing} is null when creating. */
    protected void beforeSave(T existing, T incoming) {
    }

    protected void remove(T entity) {
        repository.delete(entity);
    }

    /** What a change belongs to: of two changes of the same thing the later one wins. */
    protected String thing(T entity) {
        return name() + "/" + entity.getId();
    }

    /** The name of the list in the address, such as "tasks". */
    String name() {
        return getClass().getAnnotation(RequestMapping.class).value()[0].substring("/api/".length());
    }

    @GetMapping
    public List<T> list() {
        return repository.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public T create(@Valid @RequestBody T entity) {
        Long made = changes.made();
        if (made != null) {
            return find(made);
        }
        entity.setId(null);
        beforeSave(null, entity);
        T saved = repository.save(entity);
        changes.noteMade(thing(saved), saved.getId());
        return saved;
    }

    @PutMapping("/{id}")
    public T update(@PathVariable Long id, @Valid @RequestBody T entity) {
        T existing = find(id);
        if (!changes.takes(thing(existing))) {
            return existing;
        }
        entity.setId(id);
        beforeSave(existing, entity);
        T saved = repository.save(entity);
        changes.note(thing(saved));
        return saved;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        T existing = find(id);
        if (changes.takes(thing(existing))) {
            remove(existing);
            changes.note(thing(existing));
        }
    }

    protected T find(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
