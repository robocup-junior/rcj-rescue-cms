declare const competitionId: string;
interface ListScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;survey:LocalizedConfig[];answers(id:string):void;currentLang?:string;displayLang?:string;edit(id:string):void;go(path:string):void;delete(item:LocalizedConfig):Promise<void>}
var app = angular.module("SurveyList", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies', 'ui.select']);

app.controller('SurveyListController', ['$scope', '$uibModal', '$log', '$http', '$translate', function ($scope: ListScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    $scope.competitionId = competitionId

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    function updateList(){
        $http.get<LocalizedConfig[]>(`/api/survey/list/${competitionId}`).then(function (response) {
            $scope.survey = response.data
            for(let suvr of $scope.survey){
                let name = suvr.i18n.filter(i => i.language == currentLang && suvr.languages.some( l => l.language == i.language && l.enable));
                if(name.length == 1){
                    suvr.name = name[0].name;
                }else{
                    let name = suvr.i18n.filter(i => suvr.languages.some( l => l.language == i.language && l.enable));
                    if(name.length > 0){
                        suvr.name = name[0].name;
                    }
                }
            }
        })
    }
    updateList();
    
    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.edit = function(id: string){
        window.location.href = `/admin/${competitionId}/survey/edit/${id}`;
    }

    $scope.answers = function(id: string){
        window.location.href = `/admin/${competitionId}/survey/answers/${id}`;
    }

    $scope.delete = async function (surv: LocalizedConfig) {
        const {
            value: operation
        } = await swal({
            title: "Remove this survey?",
            text: "Are you sure you want to remove the survey: " + surv.name + '?',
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
            $http.delete(`/api/survey/delete/${competitionId}/${surv._id}`).then(function (response) {
                updateList()
            }, function (error: BrowserHttpError) {
                console.log(error)
            })
        }
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
