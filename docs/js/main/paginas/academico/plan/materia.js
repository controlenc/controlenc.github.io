import Api from "../../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/plan/materia';
  }
  async getMateriasNuevas(ofertaId, planId, nivelId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getMateriasNuevas.php`, { ofertaId, planId, nivelId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async getMateria(materiaEnPlanId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getMateria.php`, { materiaEnPlanId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addMateria(planId, nivelId, materiaId, horas, creditos, prelacion, electiva) {
    const body = { 'materia': { planId, nivelId, materiaId, horas, creditos, prelacion, electiva } };
    const response = await this.api.postRequest(
      `${this.prefix}/addMateria.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setMateria(id, horas, creditos, prelacion, electiva) {
    const body = { 'materia': { id, horas, creditos, prelacion, electiva } };
    const response = await this.api.postRequest(
      `${this.prefix}/setMateria.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delMateria(materiaEnPlanId) {
    const body = { materiaEnPlanId };
    const response = await this.api.postRequest(
      `${this.prefix}/delMateria.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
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
    this.nivelId = this.params.nivelId ?? null;
    this.id = this.params.materiaEnPlanId ?? null;
    this.nivel = ko.observable('Nivel en Plan de Estudios');

    this.prelaciones = ko.observableArray([]);
    this.prelacion = ko.observable(null);

    this.materias = ko.observableArray([]);
    this.materiaId = ko.observable(null);

    this.nombre = ko.observable('');
    this.horas = ko.observable(0.0);
    this.creditos = ko.observable(0.0);
    this.electiva = ko.observable(false);

    this.canCreate = (this.id === null && this.api.auth.isGranted('EditarPlanes'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarPlanes'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('EditarPlanes'));

    this.title = ko.observable('Materia de ' + this.nivel());
    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`materia.html`, {
        ofertaId: this.ofertaId,
        planId: this.planId,
        nivelId: this.nivelId,
        materiaEnPlanId: this.id,
      });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go('nivel.html', {
      ofertaId: this.ofertaId,
      planId: this.planId,
      nivelId: this.nivelId
    });
  }

  async refresh() {
    if (this.id === null) {
      const response = await this.model.getMateriasNuevas(this.ofertaId, this.planId, this.nivelId);
      this.nivel(response?.data?.nivel ?? 'Nivel del Plan de Estudios')
      if (response?.data && response?.data.materias) {
        this.materias(response?.data?.materias ?? []);
        this.materiaId(null);
        this.nombre('');
        this.horas(0.0);
        this.creditos(0.0);
        this.prelaciones(response?.data?.prelaciones ?? []);
        this.prelacion(null);
        this.electiva(false);
        this.title('Materia de ' + this.nivel());
      } else {
        await this.info.open(response?.message ?? `No se recibieron materias.`);
        this.goBack();
      }
    } else {
      const response = await this.model.getMateria(this.id);
      if (response?.data && response?.data.materia) {
        this.nivel(response?.data?.nivel ?? 'Nivel del Plan de Estudios')
        const materia = response?.data.materia;
        this.materias([]);
        this.materiaId(materia.materiaId);
        this.nombre(materia.materia);
        this.horas(materia.horas);
        this.creditos(materia.creditos);
        this.prelaciones(response?.data?.prelaciones ?? []);
        this.prelacion(materia.prelacion);
        this.electiva(materia.electiva);
        this.title('Materia de ' + this.nivel() + ': ' + this.nombre());
      } else {
        await this.info.open(response?.message ?? `No recibio la plan ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const response = (this.id === null)
      ? await this.model.addMateria(
        this.planId,
        this.nivelId,
        this.materiaId(),
        this.horas(),
        this.creditos(),
        this.prelacion(),
        this.electiva(),
      )
      : await this.model.setMateria(
        this.id,
        this.horas(),
        this.creditos(),
        this.prelacion(),
        this.electiva(),
      );
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.created) {
      this.id = response?.data?.id;
      this.goEdit();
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
    const response = await this.model.delMateria(this.id);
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