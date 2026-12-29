import Api from "../../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/estudiante/inscripcion/';
  }
  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }
  async getInscripcion(inscripcionId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getInscripcion.php`, { inscripcionId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async setInscripcion(inscripcion, materias) {
    const body = { inscripcion, materias };
    const response = await this.api.postRequest(
      `${this.prefix}/setInscripcion.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async delInscripcion(inscripcionId) {
    const body = { inscripcionId };
    const response = await this.api.postRequest(
      `${this.prefix}/delInscripcion.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class MateriaViewModel {
  constructor(periodoId, initState, niveles) {
    this.periodoId = periodoId;
    this.initState = initState;

    this.materiasEnPlanId = initState.materiasEnPlanId;
    this.materiaId = initState.materiaId;
    this.nombre = initState.nombre;
    this.prelacion = initState.prelacion;
    this.linkPrelacion(niveles);

    this.inscrita = ko.observable(initState.inscrita);
    this.calificacionLocal = {
      calificacionId: initState.calificacionLocal?.calificacionId,
      periodoId: initState.calificacionLocal?.periodoId,
      calificacion: ko.observable(initState.calificacionLocal?.calificacion),
    };
    this.calificacionFinal = {
      calificacionId: initState.calificacionFinal?.calificacionId,
      periodoId: initState.calificacionFinal?.periodoId,
      calificacion: initState.calificacionFinal?.calificacion,
    };
    this.resetCalificacion();
  }

  linkPrelacion(niveles) {
    if (this.initState.prelacion === null) {
      return;
    }
    for (const nivel of niveles) {
      for (const materia of nivel.materias) {
        if (materia.initState.materiasEnPlanId === this.initState.prelacion) {
          this.prelacion = materia;
          return;
        }
      }
    }
  }

  teniaCalificacionEnPeriodo() {
    return this.initState.calificacionLocal !== null;
  }

  resetCalificacion() {
    this.calificacionLocal = {
      calificacionId: this.initState.calificacionLocal?.calificacionId,
      periodoId: this.initState.calificacionLocal?.periodoId,
      calificacion: ko.observable(this.initState.calificacionLocal?.calificacion),
    };
    this.calificacionFinal = {
      calificacionId: this.initState.calificacionFinal?.calificacionId,
      periodoId: this.initState.calificacionFinal?.periodoId,
      calificacion: this.initState.calificacionFinal?.calificacion,
    };
  }

  estabaBorrada() {
    return this.initState.inscrita === null;
  }
  estabaInscrita() {
    return this.initState.inscrita !== null && this.initState.inscrita.retirada === false;
  }
  estabaRetirada() {
    return this.initState.inscrita !== null && this.initState.inscrita.retirada === true;
  }

  estaBorrada() {
    return this.inscrita() === null;
  }
  estaInscrita() {
    return this.inscrita() !== null && this.inscrita().retirada === false;
  }
  estaRetirada() {
    return this.inscrita() !== null && this.inscrita().retirada === true;
  }

  calificacionEditable() {
    return this.estaInscrita() && !this.teniaCalificacionEnPeriodo();
  }

  prelacionAprobada() {
    // No tengo prelaciones
    if (this.prelacion === null) {
      return true;
    }
    //prelacion existe, tenia calificacion y esta aprobada
    if ((this.prelacion.initState.calificacionFinal?.calificacion ?? 0.0) >= 10.0) {
      //La calificacion aprobada que tenía debe ser de otro periodo.
      return this.prelacion.initState.calificacionFinal.periodoId != this.periodoId;
    }
    return false;
  }

  inscribible() {
    const calificacion = this.initState.calificacionFinal?.calificacion ?? 0.0;
    return (
      !this.teniaCalificacionEnPeriodo() &&
      this.estaBorrada() &&
      calificacion < 10.0 &&
      this.prelacionAprobada()
    );
  }

  inscribir() {
    if (!this.inscribible()) {
      throw new Error('La materia no es inscribible');
    }
    this.inscrita({
      'materiaInscritaId': this.initState.inscrita?.materiaInscritaId,
      'retirada': false,
    });
    this.resetCalificacion();
  }

  retirable() {
    return (!this.teniaCalificacionEnPeriodo() && this.estaInscrita());
  }

  retirar() {
    if (!this.retirable()) {
      throw new Error('La materia no es retirable');
    }
    this.inscrita({
      'materiaInscritaId': this.initState.inscrita?.materiaInscritaId,
      'retirada': true,
    });
    this.resetCalificacion();
  }

  borrable() {
    return (!this.teniaCalificacionEnPeriodo() && this.estaRetirada());
  }

  borrar() {
    if (!this.borrable()) {
      throw new Error('La materia no es borrable');
    }
    this.inscrita(null);
    this.resetCalificacion();
  }

  actions() {
    if (this.teniaCalificacionEnPeriodo()) {
      return null;
    }

    if (this.estabaBorrada() && this.estaBorrada()) {
      return null;
    }

    if (this.estabaRetirada() && this.estaRetirada()) {
      return null;
    }

    const calificacion = this.calificacionLocal.calificacion();

    if (this.estabaInscrita() && this.estaInscrita()) {
      return calificacion ? {
        action: 'calificar',
        nombre: this.nombre,
        materiasEnPlanId: this.initState.materiasEnPlanId,
        materiaId: this.initState.materiaId,
        calificacion: calificacion ? parseFloat(calificacion) : null,
      } : null;
    }

    let action = null;
    if (this.estaInscrita()) {
      action = 'inscribir';
    }
    if (this.estaRetirada()) {
      action = this.estabaBorrada() ? 'inscribir' : 'retirar';
    }
    if (this.estaBorrada()) {
      action = 'borrar';
    }

    const materiaInscritaId = this.initState.inscrita?.materiaInscritaId;
    switch (action) {
      case 'inscribir':
        return {
          action: 'inscribir',
          nombre: this.nombre,
          materiasEnPlanId: this.initState.materiasEnPlanId,
          materiaId: this.initState.materiaId,
          prelacion: this.initState.prelacion,
          calificacion: calificacion ? parseFloat(calificacion) : null,
          retirada: this.estaRetirada(),
        };
      case 'retirar':
        return {
          action: 'retirar',
          nombre: this.nombre,
          materiaId: this.initState.materiaId,
          materiaInscritaId
        };
      case 'borrar':
        return {
          action: 'borrar',
          nombre: this.nombre,
          materiaId: this.initState.materiaId,
          materiaInscritaId
        };
      default:
        return null;
    }
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    this.params = loadSearchParams();

    this.estudianteId = this.params.estudianteId ?? null;
    this.id = this.params.inscripcionId ?? null;

    this.inscripcion = null;

    this.oferta = ko.observable(null);
    this.plan = ko.observable(null);
    this.periodo = ko.observable(null);
    this.retirado = ko.observable(false);
    this.niveles = ko.observableArray([]);

    this.canCreate = (this.id === null && this.model.isGranted('CrearInscripciones'));
    this.canUpdate = (this.id !== null && this.model.isGranted('EditarInscripciones'));
    this.canDelete = (this.id !== null && this.model.isGranted('BorrarInscripciones'));

    this.isDeletable = ko.pureComputed(() => {
      if (!this.canDelete) {
        return false;
      }
      for (const nivel of this.niveles()) {
        for (const materia of nivel.materias) {
          if (materia.inscrita()) {
            return false;
          }
        }
      }
      return true
    });

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';

    this.refresh();
  }

  goBack() {
    go(`../estudiante.html`, { estudianteId: this.estudianteId });
  }

  async refresh() {
    if (this.id) {
      const response = await this.model.getInscripcion(this.id);
      if (response?.message) {
        await this.info.open(response?.message);
      }
      if (response?.data?.inscripcion && response?.data?.niveles) {
        this.inscripcion = response.data.inscripcion;
        this.oferta(this.inscripcion.oferta);
        this.plan(this.inscripcion.plan);
        this.periodo(this.inscripcion.periodo);
        this.retirado(this.inscripcion.retirado);

        let niveles = [];
        for (const nivel of response.data.niveles) {
          let materias = [];
          for (const materia of nivel.materias) {
            let materiaViewModel = new MateriaViewModel(this.inscripcion.periodoId, materia, niveles);
            materias.push(materiaViewModel);
          }
          niveles.push({ nombre: nivel.nombre, materias });
        }
        this.niveles(niveles);
      } else {
        this.goBack();
      }
    }
  }

  async save() {
    document.querySelectorAll('input').forEach(input => {
      input.addEventListener('invalid', () => {
        input.closest('details').open = true;
      });
    });

    const materias = [];

    const niveles = this.niveles();
    for (const nivel of niveles) {
      for (const materia of nivel.materias) {
        const actions = materia.actions();
        if (actions) {
          materias.push(actions);
        }
      }
    }
    const response = await this.model.setInscripcion({
      id: this.id,
      retirado: this.retirado(),
    }, materias);
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.updated) {
      await this.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async remove() {
    if (!this.canDelete) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const nombre = `${this.oferta()} - ${this.plan()} - ${this.periodo()}`;
    if (!await this.confirm.open(`¿Esta seguro de eliminar '${nombre}'?`)) {
      return;
    }
    const response = await this.model.delInscripcion(this.id);
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.deleted) {
      this.goBack();
    }
  }

  getMateriasInscritas() {
    const niveles = [];
    for(const nivel of this.niveles().filter(nivel => nivel.materias.find(materia => materia.initState.inscrita))) {
      nivel.materias = nivel.materias.filter(materia => materia.initState.inscrita);
      niveles.push(nivel);
    }
    return niveles;
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));
