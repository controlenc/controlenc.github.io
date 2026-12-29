import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/periodo';
  }
  async getPeriodo(periodoId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getPeriodo.php`, { periodoId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addPeriodo(body) {
    const response = await this.api.postRequest(
      `${this.prefix}/addPeriodo.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setPeriodo(body) {
    const response = await this.api.postRequest(
      `${this.prefix}/setPeriodo.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delOferta(periodoId) {
    const body = { 'periodoId': periodoId };
    const response = await this.api.postRequest(`${this.prefix}/delPeriodo.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class MateriaViewModel {
  constructor(materia, personas) {
    this.id = materia.id;
    this.nombre = materia.nombre;

    this.profesores = ko.observableArray();

    this.initProfesor = ko.observable(null);
    this.profesor = ko.observable(this.initProfesor());

    this.initAsistente = ko.observable(null);
    this.asistente = ko.observable(this.initAsistente());

    this.asistente.subscribe((newVal) => {
      if (newVal) {
        const found = personas().find(value => value.nombre === newVal);
        if (!found) {
          this.asistente(this.initAsistente());
        }
      }
    })
  }
  isDirty() {
    return this.profesor() != this.initProfesor() || this.asistente() != this.initAsistente();
  }
  setClean() {
    this.initProfesor(this.profesor());
    this.initAsistente(this.asistente());
  }
}

class ViewModel {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.model = new Model(api);

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    this.params = loadSearchParams();
    this.ofertaId = this.params.ofertaId ?? null;
    this.planId = this.params.planId ?? null;
    this.id = this.params.periodoId ?? null;

    this.nombre = ko.observable('');
    this.fechaInicio = ko.observable('');
    this.fechaFin = ko.observable('');
    this.archived = ko.observable(false);

    this.personas = ko.observableArray();
    this.materias = ko.observableArray();

    this.title = ko.observable('Periodo Academico');
    this.canCreate = (this.id === null && this.api.auth.isGranted('CrearPeriodos'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarPeriodos'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('BorrarPeriodos'));

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`periodo.html`, {ofertaId: this.ofertaId, planId: this.planId, periodoId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go(`periodos.html`, {ofertaId: this.ofertaId, planId: this.planId});
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getPeriodo(this.id);
      if (response?.data && response?.data.periodo) {
        this.nombre(response?.data.periodo.nombre);
        this.fechaInicio(response?.data.periodo.fechaInicio);
        this.fechaFin(response?.data.periodo.fechaFin);
        this.archived(response?.data.periodo.archived);
        this.title('Periodo Academico: ' + this.nombre());

        this.personas((response?.data?.personas ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
        const materiasProfesor = (response?.data?.materiasProfesor ?? []);
        const profesores = (response?.data?.profesores ?? []);

        const materias = [];
        for (const materia of response?.data?.materias ?? []) {
          const materiaViewModel = new MateriaViewModel(materia, this.personas);
          const profesor = profesores.filter(value => value.materiaId === materia.id)[0] ?? null;
          const asistente = this.personas().find(value => value.id == profesor?.asistenteId);

          materiaViewModel.profesores(this.personas().filter(value => {
            return materiasProfesor
              .filter(value => value.materiaId === materia.id)
              .map(value => value.profesorId)
              .includes(value.id) || value.id === profesor?.profesorId;
          }));

          materiaViewModel.initProfesor(profesor?.profesorId);
          materiaViewModel.profesor(materiaViewModel.initProfesor());

          materiaViewModel.initAsistente(asistente?.nombre ?? '');
          materiaViewModel.asistente(materiaViewModel.initAsistente());

          materias.push(materiaViewModel);
        }
        this.materias(materias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))

      } else {
        await this.info.open(response?.message ?? `No recibio la periodo ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const materias = [];
    for (const materia of this.materias()) {
      if (materia.isDirty()) {
        const asistente = this.personas().find((value) => value.nombre === materia.asistente());
        materias.push({
          materiaId: materia.id,
          profesorId: materia.profesor() ?? null,
          asistenteId: asistente?.id ?? null,
        });
      }
    }

    const planId = this.planId;
    const nombre = this.nombre();
    const fechaInicio = this.fechaInicio();
    const fechaFin = this.fechaFin();
    const archived = this.archived();
    const response = (this.id === null)
      ? await this.model.addPeriodo({
        'periodo': {
          'planId': planId,
          'nombre': nombre,
          'fechaInicio': fechaInicio,
          'fechaFin': fechaFin,
          'archived': archived,
        }
      })
      : await this.model.setPeriodo({
        'periodo': {
          'id': this.id,
          'planId': planId,
          'nombre': nombre,
          'fechaInicio': fechaInicio,
          'fechaFin': fechaFin,
          'archived': archived,
        },
        'materias': materias
      });
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.created) {
      this.id = response?.data?.id;
      this.goEdit();
    }
    if (response?.data?.updated) {
      for (const materia of this.materias()) {
        if (materia.isDirty()) {
          materia.setClean();
        }
      }
    }
  }

  async remove() {
    if (!this.canDelete) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    if (!await this.confirm.open(`¿Esta seguro de eliminar '${this.nombre()}'?`)) {
      return;
    }
    const response = await this.model.delOferta(this.id);
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.deleted) {
      this.goBack();
    }
  }

  cancel() {
    this.goBack();
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));