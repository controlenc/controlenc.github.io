import Api from "../../../Api.js";
import { ConfirmDialog, go, InfoDialog, loadSearchParams, buildUrl } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/plan';
  }
  async getPlan(planId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getPlan.php`, { planId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addPlan(body) {
    const response = await this.api.postRequest(`${this.prefix}/addPlan.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setPlan(body) {
    const response = await this.api.postRequest(`${this.prefix}/setPlan.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delPlan(planId) {
    const body = {
      'planId': planId
    };
    const response = await this.api.postRequest(`${this.prefix}/delPlan.php`, body);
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
    this.id = this.params.planId ?? null;

    this.nombre = ko.observable('');
    this.archived = ko.observable(false);

    this.niveles = ko.observableArray([]);

    this.title = ko.observable('Plan de Estudios');
    this.canCreate = (this.id === null && this.api.auth.isGranted('CrearPlanes'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarPlanes'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('BorrarPlanes'));

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`plan.html`, { ofertaId: this.ofertaId, planId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go(`planes.html`, { ofertaId: this.ofertaId });
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getPlan(this.id);
      if (response?.data && response?.data.plan) {
        this.nombre(response?.data.plan.nombre);
        this.archived(response?.data.plan.archived);
        this.niveles(response?.data.niveles);
        this.title('Plan de Estudios: ' + this.nombre());
      } else {
        await this.info.open(response?.message ?? `No existe el plan ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const ofertaId = this.ofertaId;
    const nombre = this.nombre();
    const archived = this.archived();
    const response = (this.id === null)
      ? await this.model.addPlan({
        'plan': {
          'ofertaId': ofertaId,
          'nombre': nombre,
          'archived': archived,
        }
      })
      : await this.model.setPlan({
        'plan': {
          'id': this.id,
          'ofertaId': ofertaId,
          'nombre': nombre,
          'archived': archived,
        }
      });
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
    const response = await this.model.delPlan(this.id);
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

  addNivel() {
    go('plan/nivel.html', {
      ofertaId: this.ofertaId,
      planId: this.id,
    });
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));