declare const competitionId: string;
interface RoundScope extends angular.IScope {competitionId:string;competition?:CompetitionSummary;leagues?:string[];roundName?:string;rounds?:NamedRecord[];addRound():void;removeRound(round:NamedRecord):void;go(path:string):void}
var app = angular.module("RoundAdmin", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("RoundAdminController", ['$scope', '$http', function ($scope: RoundScope, $http: angular.IHttpService) {
    $scope.competitionId = competitionId

    updateRoundList()

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $http.get<string[]>("/api/teams/leagues").then(function (response) {
        $scope.leagues = response.data
        console.log($scope.leagues)
    })

    $scope.addRound = function () {
        var round = {
            name: $scope.roundName,
            competition: competitionId
        }

        $http.post("/api/rounds", round).then(function (response) {
            console.log(response)
            updateRoundList()
        }, function (error: BrowserHttpError) {
            console.log(error)
        })
    }

    $scope.removeRound = function (round: NamedRecord) {
        swal({
            title: "Remove round?",
            text: "Are you sure you want to remove the round: " +
                round.name + '?',
            type: "warning",
            showCancelButton: true,
            confirmButtonText: "Remove it!",
            confirmButtonColor: "#ec6c62"
        }).then((result) => {
            if (result.value) {
                $http.delete("/api/rounds/" + round._id).then(function (response) {
                    console.log(response)
                    updateRoundList()
                }, function (error: BrowserHttpError) {
                    console.log(error)
                })
            }
        })
    }

    function updateRoundList() {
        $http.get<NamedRecord[]>("/api/competitions/" + competitionId +
            "/rounds").then(function (response) {
            $scope.rounds = response.data
            console.log($scope.rounds)
        })
    }
    $scope.go = function (path: string) {
        window.location.href = path
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
