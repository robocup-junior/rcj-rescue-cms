declare const competitionId: string;
interface FieldScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;leagues?:string[];fieldName?:string;fields?:NamedRecord[];addField():void;removeField(field:NamedRecord):void;go(path:string):void}
var app = angular.module("FieldAdmin", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("FieldAdminController", ['$scope', '$http', function ($scope: FieldScope, $http: angular.IHttpService) {
    $scope.competitionId = competitionId

    updateFieldList()

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $http.get<string[]>("/api/teams/leagues").then(function (response) {
        $scope.leagues = response.data
    })

    $scope.addField = function () {
        var field = {
            name: $scope.fieldName,
            competition: competitionId
        }

        $http.post("/api/fields", field).then(function (response) {
            updateFieldList()
        }, function (error: BrowserHttpError) {
            console.log(error)
        })
    }

    $scope.removeField = function (field: NamedRecord) {
        swal({
            title: "Remove field?",
            text: "Are you sure you want to remove the field: " +
                field.name + '?',
            type: "warning",
            showCancelButton: true,
            confirmButtonText: "Remove it!",
            confirmButtonColor: "#ec6c62"
        }).then((result) => {
            if (result.value) {
            $http.delete("/api/fields/" + field._id).then(function (response) {
                updateFieldList()
            }, function (error: BrowserHttpError) {
                console.log(error)
            })
            }
        })
    }
    
    $scope.go = function (path: string) {
        window.location.href = path
    }

    function updateFieldList() {
        $http.get<NamedRecord[]>("/api/competitions/" + competitionId +
            "/fields").then(function (response) {
            $scope.fields = response.data
        })
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
