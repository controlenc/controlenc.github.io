import Api from "../../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../../Components.js";
import MainNav from "../../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/plan/nivel';
  }
  async getNivel(nivelId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getNivel.php`, { nivelId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addNivel(planId, nombre) {
    const body = { 'nivel': { planId, nombre } };
    const response = await this.api.postRequest(`${this.prefix}/addNivel.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setNivel(id, nombre) {
    const body = { 'nivel': { id, nombre } };
    const response = await this.api.postRequest(`${this.prefix}/setNivel.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delNivel(nivelId) {
    const body = { 'nivelId': nivelId };
    const response = await this.api.postRequest(`${this.prefix}/delNivel.php`, body);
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
    this.id = this.params.nivelId ?? null;

    this.nombre = ko.observable('');
    this.materias = ko.observableArray([]);

    this.title = ko.observable('Nivel de Plan de Estudios');
    this.canCreate = (this.id === null && this.api.auth.isGranted('EditarPlanes'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarPlanes'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('EditarPlanes'));

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`nivel.html`, {
        ofertaId: this.ofertaId,
        planId: this.planId,
        nivelId: this.id,
      });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go('../plan.html', {
      ofertaId: this.ofertaId,
      planId: this.planId
    });
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getNivel(this.id);
      if (response?.data?.nivel) {
        this.nombre(response?.data.nivel.nombre);
        this.materias(response?.data.materias ?? [])
        this.title('Nivel de Plan de Estudios: ' + this.nombre());
      } else {
        await this.info.open(response?.message ?? `No existe el nivel ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }

    const planId = this.planId;
    const nombre = this.nombre();
    const response = (this.id === null)
      ? await this.model.addNivel(planId, nombre)
      : await this.model.setNivel(this.id, nombre);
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
    const response = await this.model.delNivel(this.id);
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

  async addMateria() {
    go('materia.html', {
      ofertaId: this.ofertaId,
      planId: this.planId,
      nivelId: this.id,
    });
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));