declare const competitionId:string;
interface AdminHomeScope extends angular.IScope {competitionId:string;competitions:CompetitionSummary[];go(path:string):void;open(path:string):void;addCompetition():void;removeCompetition(competition:CompetitionSummary,event?:Event):void}
interface CreateScope extends angular.IScope {competitionName:string;ok():void;cancel():void}
interface RemoveScope extends angular.IScope {competition:CompetitionSummary;confirmationText:string;ok():void;cancel():void}
var app = angular.module("AdminHome", ['ngTouch','pascalprecht.translate', 'ngCookies', 'ui.bootstrap']);
app.controller("AdminHomeController", ['$scope', '$http', '$uibModal', function ($scope: AdminHomeScope, $http: angular.IHttpService, $uibModal: angular.ui.bootstrap.IModalService) {
    $scope.competitionId = competitionId

    updateCompetitionList()

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.open = function (path: string){
        window.open(path, "_blank");
    }

    $scope.addCompetition = function () {
        const modalInstance = $uibModal.open({
            templateUrl: 'createCompetitionModal.html',
            controller: 'CreateCompetitionController',
            size: 'md'
        });

        modalInstance.result.then(function (name: string | undefined) {
            if (name) {
                var competition = {
                    name: name
                }

                $http.post("/api/competitions", competition).then(function (response) {
                    updateCompetitionList()
                }, function (error: BrowserHttpError) {
                    console.log(error)
                    swal("Error", "Could not create competition.", "error")
                })
            }
        }, function () {
            console.log('Modal dismissed at: ' + new Date());
        });
    }

    $scope.removeCompetition = function (competition: CompetitionSummary, event?: Event) {
        if (event) event.stopPropagation();

        const modalInstance = $uibModal.open({
            templateUrl: 'removeCompetitionModal.html',
            controller: 'RemoveCompetitionController',
            size: 'md',
            resolve: {
                competition: function () {
                    return competition;
                }
            }
        });

        modalInstance.result.then(function () {
            $http.delete("/api/competitions/" + competition._id).then(function (response) {
                updateCompetitionList()
            }, function (error: BrowserHttpError) {
                console.log(error)
                swal("Error", "Could not remove competition.", "error")
            })
        }, function () {
            console.log('Modal dismissed at: ' + new Date());
        });
    }

    function updateCompetitionList() {
        $http.get<CompetitionSummary[]>("/api/competitions/").then(function (response) {
            $scope.competitions = response.data
        })
    }
}])

app.controller("CreateCompetitionController", ['$scope', '$uibModalInstance', function ($scope: CreateScope, $uibModalInstance: angular.ui.bootstrap.IModalInstanceService) {
    $scope.competitionName = ""

    $scope.ok = function () {
        $uibModalInstance.close($scope.competitionName);
    };

    $scope.cancel = function () {
        $uibModalInstance.dismiss('cancel');
    };
}]);

app.controller("RemoveCompetitionController", ['$scope', '$uibModalInstance', 'competition', function ($scope: RemoveScope, $uibModalInstance: angular.ui.bootstrap.IModalInstanceService, competition: CompetitionSummary) {
    $scope.competition = competition;
    $scope.confirmationText = "";

    $scope.ok = function () {
        $uibModalInstance.close();
    };

    $scope.cancel = function () {
        $uibModalInstance.dismiss('cancel');
    };
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
