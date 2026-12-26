declare const kind:string;
interface MailTemplateSummary {name:string;path:string}
interface MailTemplatesScope extends angular.IScope {kind:string;switchKind(kind:string):void;editorUrl(name?:string|null):string;deleteable(name:string):boolean;removeTemplate(mail:MailTemplateSummary):Promise<void>;mails?:MailTemplateSummary[];go(path:string):void}
var app = angular.module("MailTemplates", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("MailTemplatesController",['$scope', '$http', '$translate', function ($scope: MailTemplatesScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
  
  const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000
  });

  let deleted_mes: string | undefined;
  $translate('admin.mailTemplates.js.deleted').then(function (val) {
    deleted_mes = val;
  }, function (translationId) {
  // = translationId;
  });

  // The templates of the mails to the teams, or to the staff
  $scope.kind = kind;
  $scope.switchKind = function (k: string) {
    window.location.href = '/admin/mailTemplates' + (k == 'staff' ? '?kind=staff' : '');
  }
  $scope.editorUrl = function (name?: string | null) {
    return '/admin/mailTemplates/editor' + (name != null ? '/' + encodeURIComponent(name) : '') + (kind == 'staff' ? '?kind=staff' : '');
  }

  updateTemplatesList()

  $scope.deleteable = function(name: string){
    return !name.startsWith('_');
  }

  $scope.removeTemplate = async function (mail: MailTemplateSummary) {
    const {
        value: operation
    } = await swal({
        title: "Remove mail teamplate?",
        text: "Are you sure you want to remove the template: " +
          mail.name + '?',
        type: "warning",
        showCancelButton: true,
        confirmButtonText: "Yes, delete it!",
        confirmButtonColor: "#ec6c62",
        input: 'text',
        inputPlaceholder: 'Enter "DELETE" here',
        inputValidator: (value) => {
            return value != 'DELETE' && 'You need to type "DELETE" !'
        }
    })

    if (operation) {
      $http.delete("/api/mail/templates/" + encodeURIComponent(mail.path) + "?kind=" + kind).then(function (response) {
        console.log(response)
        updateTemplatesList()
        Toast.fire({
          type: 'success',
          title: deleted_mes
        })
      }, function (error: BrowserHttpError) {
        console.log(error)
        Toast.fire({
            type: 'error',
            title: "Error: " + error.statusText,
            html: error.data.msg
        })
      })
    }
}
  
  function updateTemplatesList() {
    $http.get<MailTemplateSummary[]>("/api/mail/templates?kind=" + kind).then(function (response) {
      $scope.mails = response.data
    })
  }
    
    $scope.go = function (path: string) {
        window.location.href = path
    }
}])
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
